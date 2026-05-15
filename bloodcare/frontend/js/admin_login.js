/**
 * admin_login.js
 * Handles the secure login request for hospitals and blood banks.
 */

document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("adminLoginForm");
    const API_URL = "http://localhost:5000/api/admin/login";

    const submitBtn = document.getElementById("submitBtn");
    const submitSpinner = document.getElementById("submitSpinner");
    const errorAlert = document.getElementById("error-alert");
    const errorText = document.getElementById("error-text");

    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        // Hide alert
        errorAlert.classList.add("d-none");

        // Spinner logic
        submitBtn.disabled = true;
        submitSpinner.classList.remove("d-none");

        const formData = {
            username: document.getElementById("username").value.trim(),
            password: document.getElementById("password").value.trim()
        };

        try {
            const response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (response.ok) {
                // Success! Store the admin status in localStorage (mock auth token for student project)
                localStorage.setItem("admin_auth", "true");
                localStorage.setItem("admin_org", data.organization);

                // Redirect to the secure admin dashboard
                window.location.href = "admin_dashboard.html";
            } else {
                throw new Error(data.error || "Login Failed.");
            }

        } catch (error) {
            console.error("Login Error:", error);
            errorText.textContent = error.message === "Failed to fetch"
                ? "Backend offline! Ensure app.py is running on localhost:5000."
                : error.message;
            errorAlert.classList.remove("d-none");
        } finally {
            // Restore button
            submitBtn.disabled = false;
            submitSpinner.classList.add("d-none");
        }
    });

    // --- Tab Switching Logic ---
    const loginTab = document.getElementById('login-tab');
    const registerTab = document.getElementById('register-tab');

    // Simple styling toggle for tabs to mimic Bootstrap behavior closely
    if (loginTab && registerTab) {
        loginTab.addEventListener('click', () => {
            loginTab.classList.replace('text-muted', 'text-dark');
            loginTab.classList.add('border-bottom', 'border-danger', 'border-3');

            registerTab.classList.replace('text-dark', 'text-muted');
            registerTab.classList.remove('border-bottom', 'border-danger', 'border-3');
        });

        registerTab.addEventListener('click', () => {
            registerTab.classList.replace('text-muted', 'text-dark');
            registerTab.classList.add('border-bottom', 'border-danger', 'border-3');

            loginTab.classList.replace('text-dark', 'text-muted');
            loginTab.classList.remove('border-bottom', 'border-danger', 'border-3');
        });
    }

    // --- Registration Form logic ---
    const adminRegisterForm = document.getElementById("adminRegisterForm");
    const registerBtn = document.getElementById("registerBtn");
    const registerSpinner = document.getElementById("registerSpinner");
    const registerAlert = document.getElementById("register-alert");

    if (adminRegisterForm) {
        adminRegisterForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            // Collect form data
            const orgName = document.getElementById("regOrgName").value.trim();
            const email = document.getElementById("regEmail").value.trim();
            const license = document.getElementById("regLicense").value.trim();
            const role = document.getElementById("regRole").value;
            const username = document.getElementById("regUsername").value.trim();
            const password = document.getElementById("regPassword").value;

            // Reset UI state
            registerBtn.disabled = true;
            registerSpinner.classList.remove("d-none");
            registerAlert.classList.add("d-none");

            try {
                const response = await fetch("http://localhost:5000/api/admin/register", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        organization_name: orgName,
                        email: email,
                        license_number: license,
                        role: role,
                        username: username,
                        password: password
                    })
                });

                const data = await response.json();

                if (response.ok) {
                    showRegisterAlert("success", "success", data.message || "Registration successful! Superadmin approval pending.");
                    adminRegisterForm.reset();
                } else {
                    showRegisterAlert("danger", "exclamation-circle", data.error || "Failed to register. Please try again.");
                }

            } catch (error) {
                console.error("Registration error:", error);
                showRegisterAlert("danger", "exclamation-circle", "Cannot connect to server.");
            } finally {
                registerBtn.disabled = false;
                registerSpinner.classList.add("d-none");
            }
        });
    }

    function showRegisterAlert(type, iconClass, message) {
        registerAlert.className = `alert alert-${type} mt-3`;
        registerAlert.innerHTML = `<i class="fa-solid fa-${iconClass} me-2"></i> <span>${message}</span>`;
        registerAlert.classList.remove("d-none");
    }
});
