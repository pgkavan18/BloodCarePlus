/**
 * register.js
 * Handles form validation and sending POST requests to the Flask registration API.
 */

document.addEventListener("DOMContentLoaded", () => {
    const registerForm = document.getElementById("registerForm");
    const API_URL = "http://localhost:5000/api/register";

    const submitBtn = document.getElementById("submitBtn");
    const submitSpinner = document.getElementById("submitSpinner");
    const successAlert = document.getElementById("success-alert");
    const errorAlert = document.getElementById("error-alert");
    const errorText = document.getElementById("error-text");

    registerForm.addEventListener("submit", async (e) => {
        // Prevent traditional form submission
        e.preventDefault();

        // Hide old alerts
        successAlert.classList.add("d-none");
        errorAlert.classList.add("d-none");

        // Show spinner state on button
        submitBtn.disabled = true;
        submitSpinner.classList.remove("d-none");

        // Grab values from inputs
        const formData = {
            full_name: document.getElementById("fullName").value.trim(),
            blood_group: document.getElementById("bloodGroup").value,
            phone_number: document.getElementById("phoneNumber").value.trim(),
            location: document.getElementById("location").value.trim()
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
                // Success!
                successAlert.classList.remove("d-none");
                registerForm.reset(); // clear form inputs
            } else {
                // API returned an error (e.g., 400 Bad Request)
                throw new Error(data.error || "Registration failed on the server.");
            }

        } catch (error) {
            console.error("Registration Error:", error);
            errorText.textContent = error.message === "Failed to fetch"
                ? "Could not connect to the server. Is Flask running?"
                : error.message;
            errorAlert.classList.remove("d-none");
        } finally {
            // Re-enable button
            submitBtn.disabled = false;
            submitSpinner.classList.add("d-none");
        }
    });
});
