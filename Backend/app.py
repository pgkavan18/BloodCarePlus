from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import mysql.connector
from mysql.connector import Error
from werkzeug.security import generate_password_hash, check_password_hash
import jwt
import datetime
from functools import wraps

app = Flask(__name__)
app.config['SECRET_KEY'] = 'college_project_super_secret_key_2026'

def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        if 'Authorization' in request.headers:
            parts = request.headers['Authorization'].split()
            if len(parts) == 2 and parts[0] == 'Bearer':
                token = parts[1]
        
        if not token:
            return jsonify({'error': 'Token is missing! Unauthorized access.'}), 401
        
        try:
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=["HS256"])
            current_admin = data
        except Exception as e:
            return jsonify({'error': 'Token is invalid or expired!'}), 401
            
        return f(current_admin, *args, **kwargs)
    return decorated
# Enable CORS for all routes so local HTML files can communicate with the server
CORS(app)

# Initialize Rate Limiter
from extensions import limiter
limiter.init_app(app)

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

# Import and Register Blueprints
from routes.public import public_bp
from routes.admin import admin_bp
from routes.superadmin import superadmin_bp

app.register_blueprint(public_bp, url_prefix='/api')
app.register_blueprint(admin_bp, url_prefix='/api/admin')
app.register_blueprint(superadmin_bp, url_prefix='/api/superadmin')

@app.route("/")
def home():
    return render_template("index.html")

if __name__ == '__main__':
    app.run(debug=True, host="0.0.0.0", port=5000)