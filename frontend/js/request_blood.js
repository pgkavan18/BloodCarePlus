/**
 * request_blood.js
 * Handles form validation and sending POST requests to the Flask request API.
 * Only authenticated hospital admins can access this page.
 */

document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("admin_token");
    const organization = localStorage.getItem("admin_org");

    const authGate = document.getElementById("auth-gate");
    const requestSection = document.getElementById("request-section");
    const hospitalNameDisplay = document.getElementById("hospital-name-display");
    const logoutBtn = document.getElementById("logoutBtn");

    // Auth Gate: Check if user is logged in
    if (!token) {
        authGate.classList.remove("d-none");
        requestSection.classList.add("d-none");
        return; // Stop here — don't set up form listeners
    }

    // User is authenticated — show the request form
    authGate.classList.add("d-none");
    requestSection.classList.remove("d-none");
    hospitalNameDisplay.textContent = organization || "Hospital";

    // Logout handler
    logoutBtn.addEventListener("click", () => {
        localStorage.removeItem("admin_token");
        localStorage.removeItem("admin_org");
        window.location.href = "admin_login.html";
    });

    // Form submission
    const requestForm = document.getElementById("requestForm");
    const API_URL = `${CONFIG.API_BASE_URL}/admin/request_blood`;

    const submitBtn = document.getElementById("submitBtn");
    const submitSpinner = document.getElementById("submitSpinner");
    const successAlert = document.getElementById("success-alert");
    const errorAlert = document.getElementById("error-alert");
    const errorText = document.getElementById("error-text");

    requestForm.addEventListener("submit", async (e) => {
        // Prevent traditional form submission
        e.preventDefault();

        // Hide alerts
        successAlert.classList.add("d-none");
        errorAlert.classList.add("d-none");

        // Spinner logic
        submitBtn.disabled = true;
        submitSpinner.classList.remove("d-none");

        // Collect body payload (hospital_name is auto-filled by backend from JWT)
        const formData = {
            patient_name: document.getElementById("patientName").value.trim(),
            required_blood_group: document.getElementById("requiredBloodGroup").value,
            // Parse units to integer because our Python logic inserts an INT
            units_needed: parseInt(document.getElementById("unitsNeeded").value, 10),
            contact_number: document.getElementById("contactNumber").value.trim()
        };

        try {
            const response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (response.status === 401) {
                // Token expired or invalid — redirect to login
                localStorage.removeItem("admin_token");
                localStorage.removeItem("admin_org");
                alert("Session expired. Please log in again.");
                window.location.href = "admin_login.html";
                return;
            }

            if (response.ok) {
                if (data.match_count > 0) {
                    successAlert.innerHTML = `
                        <strong><i class="fa-solid fa-check-circle me-1"></i> Success!</strong> Request created. 
                        <hr class="my-2">
                        <div class="text-success border border-success p-2 rounded bg-success-subtle">
                            <i class="fa-solid fa-bell me-1 fs-5"></i> <strong>Notification:</strong> <strong>${data.match_count} matching donor(s)</strong> are available right now!
                        </div>
                    `;
                } else {
                    successAlert.innerHTML = `<strong><i class="fa-solid fa-check-circle me-1"></i> Success!</strong> Request created.`;
                }
                successAlert.classList.remove("d-none");
                requestForm.reset();

                // Redirect back to the dashboard after 3 seconds to view the new post
                setTimeout(() => {
                    window.location.href = "dashboard.html";
                }, 3000);

            } else {
                throw new Error(data.error || "Blood request failed on the server.");
            }

        } catch (error) {
            console.error("Emergency POST Error:", error);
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
});