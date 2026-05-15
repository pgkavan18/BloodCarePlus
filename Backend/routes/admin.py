import re
import datetime
import logging
import jwt
from flask import Blueprint, request, jsonify
from mysql.connector import Error
from werkzeug.security import generate_password_hash, check_password_hash
from email_validator import validate_email, EmailNotValidError
from extensions import limiter
from .public import RECEIVE_COMPATIBILITY, VALID_BLOOD_GROUPS, send_notification

logger = logging.getLogger(__name__)

admin_bp = Blueprint('admin', __name__)

@admin_bp.route('/register', methods=['POST'])
@limiter.limit("5 per minute")
def admin_register():
    from app import get_db_connection
    data = request.json
    
    # Input validation
    try:
        email_info = validate_email(data.get('email', ''), check_deliverability=False)
        email = email_info.normalized
    except (EmailNotValidError, AttributeError) as e:
        return jsonify({'success': False, 'error': 'Invalid email format.'}), 400

    organization_name = data.get('organization_name')
    if organization_name and not re.match(r'^[a-zA-Z\s]+$', organization_name):
        return jsonify({'success': False, 'error': 'Organization name must only contain letters and spaces.'}), 400
    license_number = data.get('license_number')
    username = data.get('username')
    password = data.get('password')
    role = data.get('role')

    if not all([organization_name, license_number, username, password, role]):
        return jsonify({'success': False, 'error': 'All fields are required.'}), 400

    hashed_password = generate_password_hash(password, method='pbkdf2:sha256')

    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'error': 'Database error'}), 500

    try:
        cursor = conn.cursor()
        query = """
            INSERT INTO admins (organization_name, email, license_number, username, password_hash, role)
            VALUES (%s, %s, %s, %s, %s, %s)
        """
        cursor.execute(query, (organization_name, email, license_number, username, hashed_password, role))
        conn.commit()
        return jsonify({'success': True, 'message': 'Registration successful! Pending Superadmin approval.'}), 201
    except Error as e:
        if e.errno == 1062:
             return jsonify({'success': False, 'error': 'Username or Email is already registered.'}), 409
        logger.error(f"DB Error on admin_register: {e}")
        return jsonify({'success': False, 'error': 'Internal server error'}), 500
    finally:
        if conn and conn.is_connected():
            cursor.close()
            conn.close()

@admin_bp.route('/login', methods=['POST'])
@limiter.limit("10 per minute")
def admin_login():
    from app import get_db_connection, app
    data = request.json
    if not data or 'username' not in data or 'password' not in data:
        return jsonify({'success': False, 'error': 'Missing username or password'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'error': 'Database error'}), 500

    try:
        cursor = conn.cursor(dictionary=True)
        query = "SELECT * FROM admins WHERE username = %s"
        cursor.execute(query, (data['username'],))
        admin = cursor.fetchone()
        
        if admin and check_password_hash(admin['password_hash'], data['password']):
            if admin.get('approval_status') != 'approved':
                return jsonify({'success': False, 'error': 'Your account is pending Superadmin approval.'}), 403
                
            token = jwt.encode({
                'admin_id': admin['id'],
                'role': admin['role'],
                'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=24)
            }, app.config['SECRET_KEY'], algorithm="HS256")

            return jsonify({
                'success': True,
                'message': 'Login successful', 
                'token': token,
                'role': admin['role'],
                'organization': admin['organization_name']
            }), 200
        else:
            return jsonify({'success': False, 'error': 'Invalid username or password'}), 401
    except Error as e:
        logger.error(f"DB Error on admin_login: {e}")
        return jsonify({'success': False, 'error': 'Internal server error'}), 500
    finally:
        if conn and conn.is_connected():
            cursor.close()
            conn.close()

@admin_bp.route('/request_blood', methods=['POST'])
@limiter.limit("5 per minute")
def admin_request_blood():
    from app import get_db_connection, token_required

    @token_required
    def protected_view(current_admin):
        data = request.json

        # Required fields (hospital_name is auto-filled from admin account)
        required_fields = ['patient_name', 'required_blood_group', 'units_needed', 'contact_number']
        if not data or not all(field in data for field in required_fields):
            return jsonify({'success': False, 'error': 'Missing required fields'}), 400

        if not re.match(r'^[a-zA-Z\s]+$', data['patient_name']):
            return jsonify({'success': False, 'error': 'Patient name must only contain letters and spaces.'}), 400

        if data['required_blood_group'] not in VALID_BLOOD_GROUPS:
            return jsonify({'success': False, 'error': 'Invalid blood group.'}), 400

        if not str(data['units_needed']).isdigit() or int(data['units_needed']) <= 0:
            return jsonify({'success': False, 'error': 'Units needed must be greater than 0.'}), 400

        if not re.match(r'^\d{10}$', data['contact_number']):
            return jsonify({'success': False, 'error': 'Contact number must be exactly 10 digits.'}), 400

        # Fetch the hospital's organization name from the database
        conn = get_db_connection()
        if not conn:
            return jsonify({'success': False, 'error': 'Database error'}), 500

        try:
            cursor = conn.cursor(dictionary=True)

            # Get the admin's organization name using admin_id from the JWT
            cursor.execute("SELECT organization_name FROM admins WHERE id = %s", (current_admin['admin_id'],))
            admin_record = cursor.fetchone()
            if not admin_record:
                return jsonify({'success': False, 'error': 'Admin account not found.'}), 404

            hospital_name = admin_record['organization_name']

            query = """
                INSERT INTO blood_requests 
                (patient_name, hospital_name, required_blood_group, units_needed, contact_number)
                VALUES (%s, %s, %s, %s, %s)
            """
            cursor.execute(query, (
                data['patient_name'], hospital_name,
                data['required_blood_group'], data['units_needed'], data['contact_number']
            ))
            conn.commit()

            # Compatibility matching
            compatible_groups = RECEIVE_COMPATIBILITY[data['required_blood_group']]
            format_strings = ','.join(['%s'] * len(compatible_groups))
            match_query = f"SELECT full_name, phone_number FROM users WHERE blood_group IN ({format_strings}) AND is_available = TRUE"
            cursor.execute(match_query, tuple(compatible_groups))
            matching_donors = cursor.fetchall()

            if matching_donors:
                send_notification(matching_donors, hospital_name, data['required_blood_group'])

            return jsonify({
                'success': True,
                'message': 'Blood request created successfully',
                'match_count': len(matching_donors)
            }), 201
        except Error as e:
            logger.error(f"DB Error on admin_request_blood: {e}")
            return jsonify({'success': False, 'error': 'Internal server error'}), 500
        finally:
            if conn and conn.is_connected():
                cursor.close()
                conn.close()

    return protected_view()

@admin_bp.route('/active_requests', methods=['GET'])
def get_admin_active_requests():
    from app import get_db_connection, token_required
    
    @token_required
    def protected_view(current_admin):
        conn = get_db_connection()
        if not conn:
            return jsonify({'success': False, 'error': 'Database error'}), 500

        try:
            cursor = conn.cursor(dictionary=True) 
            query = "SELECT * FROM blood_requests WHERE status = 'active' ORDER BY request_date DESC"
            cursor.execute(query)
            requests = cursor.fetchall()
            
            # Optimized: Fetch all active donors once, filter in memory
            cursor.execute("SELECT full_name, phone_number, location, blood_group FROM users WHERE is_available = TRUE")
            all_donors = cursor.fetchall()
            
            for req in requests:
                compatible_groups = RECEIVE_COMPATIBILITY[req['required_blood_group']]
                req['matching_donors'] = [d for d in all_donors if d['blood_group'] in compatible_groups]

            return jsonify({'success': True, 'active_requests': requests}), 200
        except Error as e:
            logger.error(f"DB Error on admin_active_requests: {e}")
            return jsonify({'success': False, 'error': 'Internal server error'}), 500
        finally:
            if conn and conn.is_connected():
                cursor.close()
                conn.close()
    
    return protected_view()

@admin_bp.route('/request/<int:request_id>/fulfill', methods=['PUT'])
def fulfill_blood_request(request_id):
    from app import get_db_connection, token_required
    
    @token_required
    def protected_view(current_admin):
        conn = get_db_connection()
        if not conn:
            return jsonify({'success': False, 'error': 'Database error'}), 500

        try:
            cursor = conn.cursor()
            query = "UPDATE blood_requests SET status = 'fulfilled' WHERE id = %s"
            cursor.execute(query, (request_id,))
            conn.commit()
            
            if cursor.rowcount > 0:
                return jsonify({'success': True, 'message': 'Blood request marked as fulfilled.'}), 200
            else:
                return jsonify({'success': False, 'error': 'Blood request not found.'}), 404
        except Error as e:
            logger.error(f"DB Error on fulfill_request: {e}")
            return jsonify({'success': False, 'error': 'Internal server error'}), 500
        finally:
            if conn and conn.is_connected():
                cursor.close()
                conn.close()
                
    return protected_view()
