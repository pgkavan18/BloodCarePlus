/**
 * request_blood.js
 * Handles form validation and sending POST requests to the Flask request API.
 */

document.addEventListener("DOMContentLoaded", () => {
    const requestForm = document.getElementById("requestForm");
    const API_URL = "http://localhost:5000/api/request_blood";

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

        // Collect body payload matching strictly what app.py expects
        const formData = {
            patient_name: document.getElementById("patientName").value.trim(),
            hospital_name: document.getElementById("hospitalName").value.trim(),
            required_blood_group: document.getElementById("requiredBloodGroup").value,
            // Parse units to integer because our Python logic inserts an INT
            units_needed: parseInt(document.getElementById("unitsNeeded").value, 10),
            contact_number: document.getElementById("contactNumber").value.trim()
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
                successAlert.classList.remove("d-none");
                requestForm.reset();

                // Optional UI flare: Redirect back to the dashboard after 2 seconds to view the new post
                setTimeout(() => {
                    window.location.href = "dashboard.html";
                }, 2000);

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
