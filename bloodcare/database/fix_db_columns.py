import mysql.connector

try:
    conn = mysql.connector.connect(host='localhost', user='root', password='', database='bloodcare_db')
    cursor = conn.cursor()
    
    # 1. Add columns
    try:
        cursor.execute("ALTER TABLE admins ADD COLUMN email VARCHAR(150) UNIQUE AFTER organization_name")
        cursor.execute("ALTER TABLE admins ADD COLUMN license_number VARCHAR(100) AFTER email")
        cursor.execute("ALTER TABLE admins ADD COLUMN approval_status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending' NOT NULL AFTER role")
        print("Columns added successfully.")
    except Exception as e:
        print("Columns might already exist:", e)

    # 2. Update existing apollo_admin
    cursor.execute("UPDATE admins SET approval_status='approved' WHERE username='apollo_admin'")
    
    # 3. Insert mock pending hospital
    try:
        cursor.execute("INSERT INTO admins (organization_name, email, license_number, username, password_hash, role, approval_status) VALUES ('City General Hospital', 'contact@citygeneral.com', 'LIC-98765', 'city_admin', 'pbkdf2:sha256:1000000$ek2TahXETULlAJRI$63d387261d2d14db994db83a57a2c5032bb699c86f9c263f3247b6d507c6b124', 'hospital', 'pending')")
        print("Mock hospital inserted.")
    except Exception as e:
        print("Mock hospital might already exist:", e)

    conn.commit()
    print("Database updated!")
except Exception as e:
    print(e)
finally:
    if 'cursor' in locals():
        cursor.close()
    if 'conn' in locals() and conn.is_connected():
        conn.close()
