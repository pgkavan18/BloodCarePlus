import os
import datetime
import logging
import jwt
from flask import Blueprint, request, jsonify
from mysql.connector import Error
from werkzeug.security import check_password_hash
from extensions import limiter

logger = logging.getLogger(__name__)

superadmin_bp = Blueprint('superadmin', __name__)

@superadmin_bp.route('/login', methods=['POST'])
@limiter.limit("10 per minute")
def superadmin_login():
    from app import app
    data = request.json
    if not data or 'password' not in data:
        return jsonify({'success': False, 'error': 'Missing password'}), 400
        
    env_password_hash = os.getenv('SUPERADMIN_PASSWORD')
    # SECURE: Use check_password_hash for superadmin if hash exists, else use simple check for project
    is_valid = False
    if env_password_hash:
        is_valid = check_password_hash(env_password_hash, data['password'])
    else:
        # Fallback for simple setup
        is_valid = (data['password'] == 'supersecret123')

    if is_valid:
        token = jwt.encode({
            'admin_id': 0,
            'role': 'superadmin',
            'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=24)
        }, app.config['SECRET_KEY'], algorithm="HS256")
        return jsonify({'success': True, 'message': 'Login successful', 'token': token, 'role': 'superadmin'}), 200
    
    return jsonify({'success': False, 'error': 'Invalid superadmin password'}), 401

@superadmin_bp.route('/pending', methods=['GET'])
def superadmin_get_pending():
    from app import get_db_connection, token_required
    
    @token_required
    def protected_view(current_admin):
        if current_admin['role'] != 'superadmin':
            return jsonify({'success': False, 'error': 'Unauthorized! Superadmin access only.'}), 403
            
        conn = get_db_connection()
        if not conn:
            return jsonify({'success': False, 'error': 'Database error'}), 500

        try:
            cursor = conn.cursor(dictionary=True) 
            query = "SELECT id, organization_name, email, license_number, role, created_at FROM admins WHERE approval_status = 'pending' ORDER BY created_at ASC"
            cursor.execute(query)
            pending_hospitals = cursor.fetchall()
            return jsonify({'success': True, 'pending': pending_hospitals}), 200
        except Error as e:
            logger.error(f"DB Error on superadmin_pending: {e}")
            return jsonify({'success': False, 'error': 'Internal server error'}), 500
        finally:
            if conn and conn.is_connected():
                cursor.close()
                conn.close()
    
    return protected_view()

@superadmin_bp.route('/approve/<int:hospital_id>', methods=['PUT'])
def superadmin_approve(hospital_id):
    from app import get_db_connection, token_required
    
    @token_required
    def protected_view(current_admin):
        if current_admin['role'] != 'superadmin':
            return jsonify({'success': False, 'error': 'Unauthorized!'}), 403
            
        conn = get_db_connection()
        if not conn:
            return jsonify({'success': False, 'error': 'Database error'}), 500

        try:
            cursor = conn.cursor()
            query = "UPDATE admins SET approval_status = 'approved' WHERE id = %s"
            cursor.execute(query, (hospital_id,))
            conn.commit()
            
            if cursor.rowcount > 0:
                return jsonify({'success': True, 'message': 'Hospital approved successfully.'}), 200
            else:
                return jsonify({'success': False, 'error': 'Hospital not found.'}), 404
        except Error as e:
            logger.error(f"DB Error on superadmin_approve: {e}")
            return jsonify({'success': False, 'error': 'Internal server error'}), 500
        finally:
            if conn and conn.is_connected():
                cursor.close()
                conn.close()
                
    return protected_view()

@superadmin_bp.route('/reject/<int:hospital_id>', methods=['PUT'])
def superadmin_reject(hospital_id):
    from app import get_db_connection, token_required
    
    @token_required
    def protected_view(current_admin):
        if current_admin['role'] != 'superadmin':
            return jsonify({'success': False, 'error': 'Unauthorized!'}), 403
            
        conn = get_db_connection()
        if not conn:
            return jsonify({'success': False, 'error': 'Database error'}), 500

        try:
            cursor = conn.cursor()
            query = "UPDATE admins SET approval_status = 'rejected' WHERE id = %s"
            cursor.execute(query, (hospital_id,))
            conn.commit()
            
            if cursor.rowcount > 0:
                return jsonify({'success': True, 'message': 'Hospital rejected.'}), 200
            else:
                return jsonify({'success': False, 'error': 'Hospital not found.'}), 404
        except Error as e:
            logger.error(f"DB Error on superadmin_reject: {e}")
            return jsonify({'success': False, 'error': 'Internal server error'}), 500
        finally:
            if conn and conn.is_connected():
                cursor.close()
                conn.close()
                
    return protected_view()
