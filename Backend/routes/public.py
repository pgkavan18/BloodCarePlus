import re
import logging
from flask import Blueprint, request, jsonify
from mysql.connector import Error
from extensions import limiter

logger = logging.getLogger(__name__)

public_bp = Blueprint('public', __name__)

# Compatibility Logic (Who can Receive from Whom)
RECEIVE_COMPATIBILITY = {
    'O-': ['O-'],
    'O+': ['O+', 'O-'],
    'A-': ['A-', 'O-'],
    'A+': ['A+', 'A-', 'O+', 'O-'],
    'B-': ['B-', 'O-'],
    'B+': ['B+', 'B-', 'O+', 'O-'],
    'AB-': ['AB-', 'A-', 'B-', 'O-'],
    'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-']
}
VALID_BLOOD_GROUPS = list(RECEIVE_COMPATIBILITY.keys())

def send_notification(donors, hospital, blood_group):
    """Mock notification system"""
    for donor in donors:
        logger.info(f"[MOCK SMS] To {donor['full_name']} ({donor['phone_number']}): Urgent! {hospital} needs {blood_group} blood.")

@public_bp.route('/register', methods=['POST'])
@limiter.limit("5 per minute")
def register_donor():
    from app import get_db_connection
    data = request.json
    
    # 1. Input Validation
    required_fields = ['full_name', 'blood_group', 'phone_number', 'location']
    if not data or not all(field in data for field in required_fields):
        return jsonify({'success': False, 'error': 'Missing required fields'}), 400

    if not re.match(r'^[a-zA-Z\s]+$', data['full_name']):
        return jsonify({'success': False, 'error': 'Full name must only contain letters and spaces.'}), 400
        
    if not re.match(r'^\d{10}$', data['phone_number']):
        return jsonify({'success': False, 'error': 'Phone number must be exactly 10 digits.'}), 400
        
    if data['blood_group'] not in VALID_BLOOD_GROUPS:
        return jsonify({'success': False, 'error': 'Invalid blood group.'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'error': 'Database error'}), 500

    try:
        cursor = conn.cursor()
        query = "INSERT INTO users (full_name, blood_group, phone_number, location) VALUES (%s, %s, %s, %s)"
        cursor.execute(query, (data['full_name'], data['blood_group'], data['phone_number'], data['location']))
        conn.commit()
        logger.info(f"New donor registered: {data['phone_number']}")
        return jsonify({'success': True, 'message': 'Donor registered successfully'}), 201
    except Error as e:
        if e.errno == 1062: # Duplicate entry
            return jsonify({'success': False, 'error': 'Phone number is already registered.'}), 409
        logger.error(f"DB Error on register: {e}")
        return jsonify({'success': False, 'error': 'Internal server error'}), 500
    finally:
        if conn and conn.is_connected():
            cursor.close()
            conn.close()


@public_bp.route('/active_requests', methods=['GET'])
def get_active_requests():
    from app import get_db_connection
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'error': 'Database error'}), 500

    try:
        cursor = conn.cursor(dictionary=True) 
        query = "SELECT * FROM blood_requests WHERE status = 'active' ORDER BY request_date DESC"
        cursor.execute(query)
        requests = cursor.fetchall()
        
        # Fetch all available donors grouped by blood group
        cursor.execute("SELECT blood_group, COUNT(*) as count FROM users WHERE is_available = TRUE GROUP BY blood_group")
        donors_by_group = {row['blood_group']: row['count'] for row in cursor.fetchall()}
        
        for req in requests:
            req['contact_number'] = "Login as Admin to View"
            compatible_groups = RECEIVE_COMPATIBILITY[req['required_blood_group']]
            req['matching_donors_count'] = sum(donors_by_group.get(bg, 0) for bg in compatible_groups)

        return jsonify({'success': True, 'active_requests': requests}), 200
    except Error as e:
        logger.error(f"DB Error on get_active_requests: {e}")
        return jsonify({'success': False, 'error': 'Internal server error'}), 500
    finally:
        if conn and conn.is_connected():
            cursor.close()
            conn.close()
