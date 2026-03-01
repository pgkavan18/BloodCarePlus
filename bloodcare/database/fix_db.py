import mysql.connector

try:
    conn = mysql.connector.connect(host='localhost', user='root', password='', database='bloodcare_db')
    cursor = conn.cursor()
    cursor.execute("UPDATE admins SET password_hash='pbkdf2:sha256:1000000$ek2TahXETULlAJRI$63d387261d2d14db994db83a57a2c5032bb699c86f9c263f3247b6d507c6b124' WHERE username='apollo_admin'")
    conn.commit()
    print("Database updated!")
except Exception as e:
    print(e)
finally:
    if 'cursor' in locals():
        cursor.close()
    if 'conn' in locals() and conn.is_connected():
        conn.close()
