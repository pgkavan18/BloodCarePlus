# blood care+ — Project Documentation

## 1. Introduction

**Project Title:** blood care+ — Blood Donor Management System
**Domain:** Healthcare / Community Service
**Target Region:** Kodagu District, Karnataka
**Year:** 2026

### 1.1 Problem Statement
In emergency medical situations, finding compatible blood donors quickly is critical. Rural areas like Kodagu district lack a centralized digital platform to connect patients in need with available donors. Hospitals rely on manual phone chains and notice boards, causing dangerous delays.

### 1.2 Objective
To develop a full-stack web application that:
- Allows citizens to register as blood donors.
- Enables families to post emergency blood requests publicly.
- Provides hospitals with a secure portal to view donor contact details.
- Implements a Superadmin system for approving hospital registrations.
- Uses blood group compatibility matching to find suitable donors instantly.

### 1.3 Scope
- Public-facing donor registration and emergency request system.
- Role-based access control (Public, Hospital Admin, Superadmin).
- JWT-based authentication for secure hospital access.
- Real-time blood compatibility matching (8 blood groups).
- Rate limiting to prevent API abuse.

---

## 2. System Architecture

### 2.1 Technology Stack

| Layer | Technology | Purpose |
|:------|:-----------|:--------|
| Frontend | HTML5, CSS3, JavaScript (ES6+) | User interface and interaction |
| UI Framework | Bootstrap 5.3.2 | Responsive layout and components |
| Icons | Font Awesome 6.4.2 | Visual icons throughout the UI |
| Charts | Chart.js | Blood group analytics visualization |
| Backend | Python 3 + Flask | REST API server |
| Database | MySQL (via XAMPP) | Persistent data storage |
| Authentication | JWT (JSON Web Tokens) | Secure admin/superadmin sessions |
| Password Security | Werkzeug (pbkdf2:sha256) | Password hashing |
| Rate Limiting | Flask-Limiter | API abuse prevention |

### 2.2 Architecture Overview

```
FRONTEND (Browser)
  index.html, dashboard.html, register.html,
  request_blood.html, admin_login.html,
  admin_dashboard.html, superadmin.html
  js/config.js (API URL configuration)
        |
        |  HTTP Requests (fetch API)
        v
BACKEND (Flask API on port 5000)
  app.py (Main application)
    ├── routes/public.py    (Public API)
    ├── routes/admin.py     (Secure hospital API)
    └── routes/superadmin.py (Approval API)
  extensions.py (Rate Limiter)
        |
        |  mysql.connector
        v
DATABASE (MySQL via XAMPP)
  ├── users           (Blood donors)
  ├── blood_requests  (Emergency requests)
  └── admins          (Hospital accounts)
```

### 2.3 Design Pattern
The backend follows the Blueprint Pattern — a modular architecture where related routes are grouped into separate files (public, admin, superadmin) and registered with the main Flask app. This promotes:
- Separation of Concerns: Each module handles one responsibility.
- Maintainability: Changes to one module don't affect others.
- Scalability: New modules can be added without modifying existing code.

---

## 3. Database Design

### 3.1 Table: users (Blood Donors)

| Column | Type | Constraints | Description |
|:-------|:-----|:------------|:------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Unique donor ID |
| full_name | VARCHAR(100) | NOT NULL | Donor's full name |
| blood_group | ENUM (8 types) | NOT NULL | Blood type |
| phone_number | VARCHAR(15) | NOT NULL | Contact number |
| location | VARCHAR(255) | NOT NULL | Town in Kodagu |
| is_available | BOOLEAN | DEFAULT TRUE | Availability toggle |
| registration_date | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Auto-set on insert |

### 3.2 Table: blood_requests (Emergency Requests)

| Column | Type | Constraints | Description |
|:-------|:-----|:------------|:------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Unique request ID |
| patient_name | VARCHAR(100) | NOT NULL | Patient's name |
| hospital_name | VARCHAR(150) | NOT NULL | Hospital in Kodagu |
| required_blood_group | ENUM (8 types) | NOT NULL | Blood type needed |
| units_needed | INT | NOT NULL, CHECK > 0 | Volume required |
| contact_number | VARCHAR(15) | NOT NULL | Family contact |
| status | ENUM('active','fulfilled') | DEFAULT 'active' | Request lifecycle |
| request_date | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Auto-set |

### 3.3 Table: admins (Hospital/Blood Bank Accounts)

| Column | Type | Constraints | Description |
|:-------|:-----|:------------|:------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Unique admin ID |
| organization_name | VARCHAR(150) | NOT NULL | Hospital name |
| email | VARCHAR(150) | UNIQUE | Contact email |
| license_number | VARCHAR(100) | — | Medical license |
| username | VARCHAR(50) | UNIQUE, NOT NULL | Login username |
| password_hash | VARCHAR(255) | NOT NULL | Hashed password |
| role | ENUM('hospital','blood_bank','superadmin') | NOT NULL | Account type |
| approval_status | ENUM('pending','approved','rejected') | DEFAULT 'pending' | Approval state |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Registration date |

---

## 4. Design Process

### 4.1 UI/UX Design Principles
1. Emergency-First: Red color scheme communicates urgency. Critical actions use large, bold buttons.
2. Mobile-Responsive: Bootstrap grid ensures usability on phones (hospital staff in corridors).
3. Progressive Disclosure: Public users see masked contacts; admins see full details after login.
4. Micro-Animations: Card hover effects, heartbeat animation on blood drop icon, and loading spinners.
5. Accessibility: Semantic HTML, ARIA labels, high-contrast text, and keyboard-navigable forms.

### 4.2 Color Palette

| Element | Color | Hex Code | Usage |
|:--------|:------|:---------|:------|
| Primary | Red | #DC3545 | Headers, CTAs, urgency |
| Secondary | Dark | #212529 | Admin portals, secure areas |
| Accent | Gold | #FFC107 | Superadmin, highlights |
| Background | Light Gray | #F8F9FA | Page backgrounds |
| Success | Green | #198754 | Donor matches, approvals |

### 4.3 Custom CSS Features
- Heartbeat animation on blood drop icons for visual urgency.
- Card hover effects with subtle red shadow glow for interactivity.
- Soft badge edges with box shadows for premium feel.
- Inter font family for modern, clean typography.

### 4.4 Page Flow

```
Landing Page (index.html)
  ├── Register as Donor (register.html)
  ├── Request Blood (request_blood.html)
  ├── Public Dashboard (dashboard.html)
  │     └── View active requests (masked contacts)
  ├── Hospital Login (admin_login.html)
  │     ├── Login Tab -> Admin Dashboard (admin_dashboard.html)
  │     │     ├── View unmasked contacts
  │     │     ├── Call family directly (tel: links)
  │     │     └── Mark request as fulfilled
  │     └── Register Tab -> Submit for Superadmin approval
  └── Superadmin Portal (superadmin.html)
        ├── View pending hospital registrations
        ├── Approve hospitals
        └── Reject hospitals
```

---

## 5. Module Descriptions

### 5.1 Public Module (routes/public.py)
Handles all unauthenticated, public-facing functionality.

| Endpoint | Method | Description |
|:---------|:-------|:------------|
| /api/register | POST | Register a new blood donor |
| /api/request_blood | POST | Create an emergency blood request |
| /api/active_requests | GET | Fetch active requests (contacts masked) |

Key Features:
- Input validation using regex (names: letters only, phone: exactly 10 digits).
- Blood group compatibility matching using a medical compatibility table.
- Mock SMS notification system for matching donors.
- Rate limited to 5 requests per minute.

### 5.2 Admin Module (routes/admin.py)
Secure hospital and blood bank operations.

| Endpoint | Method | Auth | Description |
|:---------|:-------|:-----|:------------|
| /api/admin/register | POST | No | Hospital registration (pending approval) |
| /api/admin/login | POST | No | JWT token generation |
| /api/admin/active_requests | GET | JWT | Fetch requests with unmasked contacts |
| /api/admin/request/<id>/fulfill | PUT | JWT | Mark request as fulfilled |

Key Features:
- Password hashing with PBKDF2-SHA256 (industry standard).
- JWT tokens with 24-hour expiry for session management.
- Email validation using email-validator library.
- Full donor details visible to authenticated admins only.

### 5.3 Superadmin Module (routes/superadmin.py)
Administrative oversight and hospital approval workflow.

| Endpoint | Method | Auth | Description |
|:---------|:-------|:-----|:------------|
| /api/superadmin/login | POST | Password | Superadmin authentication |
| /api/superadmin/pending | GET | JWT | List pending hospital registrations |
| /api/superadmin/approve/<id> | PUT | JWT | Approve a hospital |
| /api/superadmin/reject/<id> | PUT | JWT | Reject a hospital |

---

## 6. Security Implementation

### 6.1 Authentication Flow

```
Hospital Admin Login:
  1. Admin submits username + password
  2. Server verifies against hashed password in DB
  3. Server checks approval_status == 'approved'
  4. Server generates JWT token (24hr expiry)
  5. Token stored in browser localStorage
  6. All subsequent requests include: Authorization: Bearer <token>
```

### 6.2 Security Measures

| Measure | Implementation | Purpose |
|:--------|:---------------|:--------|
| Password Hashing | Werkzeug PBKDF2-SHA256 | Passwords never stored in plain text |
| JWT Authentication | PyJWT with HS256 | Stateless, secure session tokens |
| Rate Limiting | Flask-Limiter (5-10/min) | Prevent brute-force and spam |
| Input Validation | Regex on both client and server | Prevent injection attacks |
| CORS | Flask-CORS | Control cross-origin access |
| Data Masking | Contact numbers hidden publicly | Privacy protection |
| Client-Side Guards | localStorage token check | Redirect unauthorized users |

### 6.3 Blood Group Compatibility Table

```
Recipient -> Can Receive From:
  O-  <- [O-]
  O+  <- [O+, O-]
  A-  <- [A-, O-]
  A+  <- [A+, A-, O+, O-]
  B-  <- [B-, O-]
  B+  <- [B+, B-, O+, O-]
  AB- <- [AB-, A-, B-, O-]
  AB+ <- [AB+, AB-, A+, A-, B+, B-, O+, O-]  (Universal Recipient)
```

This compatibility logic is implemented in routes/public.py and used for intelligent donor matching.

---

## 7. Frontend Pages Summary

| Page | File | Purpose |
|:-----|:-----|:--------|
| Landing Page | index.html | Hero section, CTAs, How It Works |
| Public Dashboard | dashboard.html | Active requests with masked contacts + chart |
| Donor Registration | register.html | Form to register as a blood donor |
| Blood Request | request_blood.html | Form to post an emergency request |
| Hospital Login | admin_login.html | Login + Registration tabs for hospitals |
| Admin Dashboard | admin_dashboard.html | Unmasked data, donor matching, fulfill |
| Superadmin Portal | superadmin.html | Approve/reject pending registrations |

---

## 8. Project File Structure

```
bloodcare/
├── Backend/
│   ├── __init__.py              # Package marker
│   ├── app.py                   # Main Flask application
│   ├── extensions.py            # Rate limiter configuration
│   ├── requirements.txt         # Python dependencies
│   └── routes/
│       ├── __init__.py          # Package marker
│       ├── public.py            # Public API routes
│       ├── admin.py             # Secure admin routes
│       └── superadmin.py        # Superadmin approval routes
├── database/
│   └── database.sql             # Schema + seed data
├── frontend/
│   ├── index.html               # Landing page
│   ├── dashboard.html           # Public dashboard
│   ├── register.html            # Donor registration
│   ├── request_blood.html       # Emergency request form
│   ├── admin_login.html         # Hospital login/register
│   ├── admin_dashboard.html     # Secure admin dashboard
│   ├── superadmin.html          # Superadmin portal
│   ├── css/
│   │   └── style.css            # Custom animations and styles
│   └── js/
│       ├── config.js            # API base URL configuration
│       ├── dashboard.js         # Public dashboard logic
│       ├── register.js          # Donor registration logic
│       ├── request_blood.js     # Blood request form logic
│       ├── admin_login.js       # Admin login + registration
│       ├── admin_dashboard.js   # Secure dashboard logic
│       └── superadmin.js        # Superadmin approval logic
└── DOCUMENTATION.md             # This file
```

---

## 9. Installation and Setup

### Prerequisites
- Python 3.8 or higher
- XAMPP (for MySQL and Apache)
- Web browser (Chrome, Firefox, or Edge)

### Step 1: Database Setup
1. Open XAMPP Control Panel and start Apache and MySQL.
2. Open http://localhost/phpmyadmin in your browser.
3. Create a new database named: bloodcare_db
4. Click the Import tab and select: database/database.sql
5. Click Go to execute.

### Step 2: Install Python Dependencies
```
pip install -r Backend/requirements.txt
```

### Step 3: Start the Flask Server
```
python Backend/app.py
```
The server will start at: http://127.0.0.1:5000

### Step 4: Open the Website
Open frontend/index.html in your web browser.

---

## 10. Testing Credentials

| Role | Username | Password |
|:-----|:---------|:---------|
| Hospital Admin | apollo_admin | admin123 |
| Superadmin | (prompted on page) | supersecret123 |

---

## 11. Future Enhancements
- Real SMS notifications via Twilio API.
- Donor availability scheduling (date-based).
- Blood inventory tracking for hospitals.
- Mobile application using React Native.
- Google Maps integration for nearest donor location.
- Donor history and donation frequency tracking.

---

## 12. Conclusion
blood care+ is a full-stack web application that addresses the critical need for rapid blood donor matching in Kodagu district. The system implements industry-standard security practices (JWT, password hashing, rate limiting), a modular backend architecture (Flask Blueprints), and a responsive, user-friendly frontend. The role-based access control ensures data privacy while enabling efficient emergency response workflows for hospitals.

---

(c) 2026 - blood care+ | Student College Project
