CREATE DATABASE IF NOT EXISTS bloodcare_db;
USE bloodcare_db;

-- Table to store donor information
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    blood_group ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NOT NULL,
    phone_number VARCHAR(15) NOT NULL,
    location VARCHAR(255) NOT NULL,
    is_available BOOLEAN DEFAULT TRUE NOT NULL,
    registration_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table to store emergency blood requests
CREATE TABLE IF NOT EXISTS blood_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_name VARCHAR(100) NOT NULL,
    hospital_name VARCHAR(150) NOT NULL COMMENT 'Hospital in Kodagu',
    required_blood_group ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NOT NULL,
    units_needed INT NOT NULL CHECK (units_needed > 0),
    contact_number VARCHAR(15) NOT NULL,
    status ENUM('active', 'fulfilled') DEFAULT 'active' NOT NULL,
    request_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table to store admin credentials (hospitals & blood banks)
CREATE TABLE IF NOT EXISTS admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organization_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) UNIQUE,
    license_number VARCHAR(100),
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('hospital', 'blood_bank', 'superadmin') NOT NULL,
    approval_status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending' NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert a mock admin for testing (Password is "admin123" hashed using Werkzeug)
-- Password hash generated using: generate_password_hash('admin123')
INSERT INTO admins (organization_name, email, license_number, username, password_hash, role, approval_status) 
VALUES ('Apollo BGS Hospital', 'admin@apollobgs.com', 'LIC-12345', 'apollo_admin', 'pbkdf2:sha256:1000000$ek2TahXETULlAJRI$63d387261d2d14db994db83a57a2c5032bb699c86f9c263f3247b6d507c6b124', 'hospital', 'approved');

-- Insert a mock pending registration for testing the superadmin flow
INSERT INTO admins (organization_name, email, license_number, username, password_hash, role, approval_status) 
VALUES ('City General Hospital', 'contact@citygeneral.com', 'LIC-98765', 'city_admin', 'pbkdf2:sha256:1000000$ek2TahXETULlAJRI$63d387261d2d14db994db83a57a2c5032bb699c86f9c263f3247b6d507c6b124', 'hospital', 'pending');