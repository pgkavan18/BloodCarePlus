/**
 * dashboard.js
 * Handles fetching dynamic blood request data from the Flask API and injecting it into the HTML UI.
 */

document.addEventListener("DOMContentLoaded", () => {
    // API URL where our Flask backend is listening
    const API_URL = "http://localhost:5000/api/active_requests";

    // UI Element References
    const gridElement = document.getElementById("requests-grid");
    const loadingElement = document.getElementById("loading-spinner");
    const errorElement = document.getElementById("error-message");
    const emptyElement = document.getElementById("empty-message");

    // Fetch active requests on page load
    fetchActiveRequests();

    async function fetchActiveRequests() {
        try {
            // Initiate the GET request to our local python backend
            const response = await fetch(API_URL);

            // Check if HTTP response status is not OK (e.g. 404 or 500)
            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }

            // Parse the JSON data from the response
            const data = await response.json();

            // Hide the loading spinner
            loadingElement.classList.add("d-none");

            // Extract the 'active_requests' array from the JSON we returned in app.py
            const requests = data.active_requests;

            // Check if the array is empty
            if (!requests || requests.length === 0) {
                emptyElement.classList.remove("d-none");
            } else {
                // We have data! Render the cards.
                renderRequestCards(requests);
                gridElement.classList.remove("d-none");
            }

        } catch (error) {
            console.error("Error fetching blood requests:", error);
            // Hide spinner and show error UI
            loadingElement.classList.add("d-none");
            errorElement.classList.remove("d-none");
        }
    }

    /**
     * Iterates over the array of request objects and dynamically creates HTML structure for each using Bootstrap cards.
     */
    function renderRequestCards(requests) {
        // Clear any existing contents (just in case)
        gridElement.innerHTML = '';

        requests.forEach(req => {
            // Determine a badge color based on blood type (just for visual flair)
            let badgeClass = "bg-danger";
            if (req.required_blood_group.includes('O')) badgeClass = "bg-primary";
            if (req.required_blood_group.includes('AB')) badgeClass = "bg-warning text-dark";

            // Format date to be more readable
            const requestDate = new Date(req.request_date).toLocaleDateString();

            // Create the HTML template literal for a Bootstrap card
            const cardHTML = `
                <div class="col">
                    <div class="card h-100 shadow-sm border-0 border-top border-danger border-4">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center mb-3">
                                <h5 class="card-title fw-bold mb-0">${req.patient_name}</h5>
                                <span class="badge ${badgeClass} fs-6 rounded-pill p-2">
                                    <i class="fa-solid fa-droplet me-1"></i> ${req.required_blood_group}
                                </span>
                            </div>
                            
                            <p class="card-text text-muted small mb-3">
                                <i class="fa-regular fa-clock me-1"></i> Posted: ${requestDate}
                            </p>

                            <ul class="list-group list-group-flush mb-3">
                                <li class="list-group-item px-0 border-0 py-1">
                                    <i class="fa-solid fa-hospital text-danger me-2"></i>
                                    <strong>Hospital:</strong> ${req.hospital_name}
                                </li>
                                <li class="list-group-item px-0 border-0 py-1">
                                    <i class="fa-solid fa-notes-medical text-danger me-2"></i>
                                    <strong>Units Needed:</strong> ${req.units_needed} Volume(s)
                                </li>
                            </ul>
                            
                            <div class="mt-auto pt-3 text-center">
                                ${req.contact_number === "Login as Admin to View"
                    ? `<a href="admin_login.html" class="btn btn-secondary w-100 fw-bold shadow-sm">
                                            <i class="fa-solid fa-lock me-2"></i>Login to View Contact
                                       </a>`
                    : `<a href="tel:${req.contact_number}" class="btn btn-danger w-100 fw-bold shadow-sm">
                                            <i class="fa-solid fa-phone me-2"></i>Contact Family
                                       </a>`
                }
                            </div>
                        </div>
                    </div>
                </div>
            `;

            // Append the generated HTML into our grid container
            gridElement.insertAdjacentHTML('beforeend', cardHTML);
        });
    }
});
