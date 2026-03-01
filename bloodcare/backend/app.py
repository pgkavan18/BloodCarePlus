from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import mysql.connector
from mysql.connector import Error
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
# Enable CORS for all routes so local HTML files can communicate with the server
CORS(app)

# Database connection configuration
DB_CONFIG = {
    'host': 'localhost',
    'user': 'root', # default XAMPP username
    'password': '', # default XAMPP password is empty
    'database': 'bloodcare_db'
}

def get_db_connection():
    """Establish and return a connection to the MySQL database."""
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        if conn.is_connected():
            return conn
    except Error as e:
        print(f"Error connecting to MySQL Database: {e}")
        return None

@app.route("/")
def home():
    return render_template("index.html")

@app.route('/api/register', methods=['POST'])
def register_donor():
    """Endpoint to insert a new donor into the users table."""
    data = request.json
    
    # Basic validation to ensure required fields are present
    required_fields = ['full_name', 'blood_group', 'phone_number', 'location']
    if not data or not all(field in data for field in required_fields):
        return jsonify({'error': 'Missing required fields'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor()
        query = """
            INSERT INTO users (full_name, blood_group, phone_number, location)
            VALUES (%s, %s, %s, %s)
        """
        values = (data['full_name'], data['blood_group'], data['phone_number'], data['location'])
        cursor.execute(query, values)
        conn.commit()
        
        return jsonify({'message': 'Donor registered successfully', 'donor_id': cursor.lastrowid}), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        if conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/api/request_blood', methods=['POST'])
def request_blood():
    """Endpoint to insert a new emergency into the blood_requests table."""
    data = request.json
    
    required_fields = ['patient_name', 'hospital_name', 'required_blood_group', 'units_needed', 'contact_number']
    if not data or not all(field in data for field in required_fields):
        return jsonify({'error': 'Missing required fields'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor()
        query = """
            INSERT INTO blood_requests 
            (patient_name, hospital_name, required_blood_group, units_needed, contact_number)
            VALUES (%s, %s, %s, %s, %s)
        """
        values = (
            data['patient_name'], 
            data['hospital_name'], 
            data['required_blood_group'], 
            data['units_needed'], 
            data['contact_number']
        )
        cursor.execute(query, values)
        conn.commit()
        
        return jsonify({'message': 'Blood request created successfully', 'request_id': cursor.lastrowid}), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        if conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/api/active_requests', methods=['GET'])
def get_active_requests():
    """PUBLIC endpoint fetching active requests. Masks sensitive phone numbers."""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor(dictionary=True) 
        query = "SELECT * FROM blood_requests WHERE status = 'active' ORDER BY request_date DESC"
        cursor.execute(query)
        requests = cursor.fetchall()
        
        # MASK THE PHONE NUMBERS FOR NON-ADMINS
        for req in requests:
            req['contact_number'] = "Login as Admin to View"

        return jsonify({'active_requests': requests}), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        if conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/api/admin/register', methods=['POST'])
def admin_register():
    """Allows new hospitals or blood banks to register. Their status will default to pending."""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        data = request.json
        organization_name = data.get('organization_name')
        email = data.get('email')
        license_number = data.get('license_number')
        username = data.get('username')
        password = data.get('password')
        role = data.get('role')

        if not all([organization_name, email, license_number, username, password, role]):
            return jsonify({'error': 'All fields are required.'}), 400

        # Hash the password
        hashed_password = generate_password_hash(password, method='pbkdf2:sha256')

        cursor = conn.cursor()
        query = """
            INSERT INTO admins (organization_name, email, license_number, username, password_hash, role)
            VALUES (%s, %s, %s, %s, %s, %s)
        """
        cursor.execute(query, (organization_name, email, license_number, username, hashed_password, role))
        conn.commit()

        return jsonify({'message': 'Registration successful! Your account is pending Superadmin approval.'}), 201
    except Error as e:
        # Check if the error is a duplicate entry for username or email
        if e.errno == 1062:
             return jsonify({'error': 'Username or Email is already registered.'}), 409
        return jsonify({'error': str(e)}), 500
    finally:
        if conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    """Authenticates a hospital or blood bank admin."""
    data = request.json
    
    if not data or 'username' not in data or 'password' not in data:
        return jsonify({'error': 'Missing username or password'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor(dictionary=True)
        query = "SELECT * FROM admins WHERE username = %s"
        cursor.execute(query, (data['username'],))
        admin = cursor.fetchone()
        
        if admin and check_password_hash(admin['password_hash'], data['password']):
            if admin.get('approval_status') != 'approved':
                return jsonify({'error': 'Your account is pending Superadmin approval.'}), 403
                
            # Login successful. For a simple student project we return the admin ID instead of JWT tokens.
            return jsonify({
                'message': 'Login successful', 
                'admin_id': admin['id'],
                'organization': admin['organization_name']
            }), 200
        else:
            return jsonify({'error': 'Invalid username or password'}), 401
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        if conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/api/admin/active_requests', methods=['GET'])
def get_admin_active_requests():
    """SECURE endpoint fetching active requests. Exposes exact phone numbers."""
    # In a production app, we would verify a secure token/session here.
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor(dictionary=True) 
        query = "SELECT * FROM blood_requests WHERE status = 'active' ORDER BY request_date DESC"
        cursor.execute(query)
        requests = cursor.fetchall()
        
        return jsonify({'active_requests': requests}), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        if conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/api/admin/request/<int:request_id>/fulfill', methods=['PUT'])
def fulfill_blood_request(request_id):
    """Marks a blood request as fulfilled so it no longer appears on active dashboards."""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor()
        query = "UPDATE blood_requests SET status = 'fulfilled' WHERE id = %s"
        cursor.execute(query, (request_id,))
        conn.commit()
        
        if cursor.rowcount > 0:
            return jsonify({'message': 'Blood request marked as fulfilled.'}), 200
        else:
            return jsonify({'error': 'Blood request not found.'}), 404
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        if conn.is_connected():
            cursor.close()
            conn.close()

# --- SUPERADMIN ROUTES ---

@app.route('/api/superadmin/pending', methods=['GET'])
def superadmin_get_pending():
    """Fetches all hospitals/blood banks that are pending approval."""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor(dictionary=True) 
        # Exclude password hashes from the response for security
        query = "SELECT id, organization_name, email, license_number, role, created_at FROM admins WHERE approval_status = 'pending' ORDER BY created_at ASC"
        cursor.execute(query)
        pending_hospitals = cursor.fetchall()
        
        return jsonify({'pending': pending_hospitals}), 200
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        if conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/api/superadmin/approve/<int:hospital_id>', methods=['PUT'])
def superadmin_approve(hospital_id):
    """Updates a hospital approval_status to approved."""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor()
        query = "UPDATE admins SET approval_status = 'approved' WHERE id = %s"
        cursor.execute(query, (hospital_id,))
        conn.commit()
        
        if cursor.rowcount > 0:
            return jsonify({'message': 'Hospital approved successfully.'}), 200
        else:
            return jsonify({'error': 'Hospital not found.'}), 404
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        if conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/api/superadmin/reject/<int:hospital_id>', methods=['PUT'])
def superadmin_reject(hospital_id):
    """Updates a hospital approval_status to rejected."""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor()
        query = "UPDATE admins SET approval_status = 'rejected' WHERE id = %s"
        cursor.execute(query, (hospital_id,))
        conn.commit()
        
        if cursor.rowcount > 0:
            return jsonify({'message': 'Hospital rejected.'}), 200
        else:
            return jsonify({'error': 'Hospital not found.'}), 404
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        if conn.is_connected():
            cursor.close()
            conn.close()

if __name__ == '__main__':
    app.run(debug=True, host="0.0.0.0", port=5000)
