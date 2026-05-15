/**
 * admin_dashboard.js
 * Handles fetching the unmasked blood requests from the SECURE Flask API endpoint.
 */

document.addEventListener("DOMContentLoaded", () => {
    // API URL for the SECURE endpoint
    const API_URL = "http://localhost:5000/api/admin/active_requests";

    // UI Element References
    const gridElement = document.getElementById("requests-grid");
    const loadingElement = document.getElementById("loading-spinner");
    const errorElement = document.getElementById("error-message");
    const emptyElement = document.getElementById("empty-message");

    // Display organization name
    const orgName = localStorage.getItem("admin_org");
    if (orgName) {
        document.getElementById("org-name").textContent = orgName;
    }

    // Logout functionality
    document.getElementById("logoutBtn").addEventListener("click", () => {
        localStorage.removeItem("admin_auth");
        localStorage.removeItem("admin_org");
        window.location.href = "dashboard.html"; // Redirect to public dashboard
    });

    // Fetch secure active requests on page load
    fetchAdminRequests();

    async function fetchAdminRequests() {
        try {
            // Initiate the GET request to our secure local backend endpoint
            const response = await fetch(API_URL);

            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }

            const data = await response.json();

            loadingElement.classList.add("d-none");
            const requests = data.active_requests;

            if (!requests || requests.length === 0) {
                emptyElement.classList.remove("d-none");
            } else {
                renderAdminCards(requests);
                gridElement.classList.remove("d-none");
            }

        } catch (error) {
            console.error("Error fetching secure blood requests:", error);
            loadingElement.classList.add("d-none");
            errorElement.classList.remove("d-none");
        }
    }

    /**
     * Iterates over the array of SECURE request objects containing UNMASKED phone numbers.
     */
    function renderAdminCards(requests) {
        gridElement.innerHTML = '';

        requests.forEach(req => {
            let badgeClass = "bg-danger";
            if (req.required_blood_group.includes('O')) badgeClass = "bg-primary";
            if (req.required_blood_group.includes('AB')) badgeClass = "bg-warning text-dark";

            const requestDate = new Date(req.request_date).toLocaleDateString();

            const cardHTML = `
                <div class="col">
                    <div class="card h-100 shadow-sm border-0 border-top border-dark border-4">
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
                                    <i class="fa-solid fa-hospital text-dark me-2"></i>
                                    <strong>Hospital:</strong> ${req.hospital_name}
                                </li>
                                <li class="list-group-item px-0 border-0 py-1">
                                    <i class="fa-solid fa-notes-medical text-dark me-2"></i>
                                    <strong>Units Needed:</strong> ${req.units_needed} Volume(s)
                                </li>
                                <!-- SECURE UNMASKED CONTACT INFO -->
                                <li class="list-group-item px-0 border-0 py-2 bg-light rounded mt-2 text-center border">
                                    <i class="fa-solid fa-phone text-success me-2"></i>
                                    <span class="fs-5 fw-bold text-success">${req.contact_number}</span>
                                </li>
                            </ul>
                            
                            <div class="mt-auto pt-2 d-flex flex-column gap-2 text-center">
                                <a href="tel:${req.contact_number}" class="btn btn-outline-success w-100 fw-bold shadow-sm">
                                    <i class="fa-solid fa-phone-volume me-2"></i>Call Family Now
                                </a>
                                <button class="btn btn-primary w-100 fw-bold shadow-sm" onclick="markRequestFulfilled(${req.id})">
                                    <i class="fa-solid fa-check-double me-2"></i>Mark as Fulfilled
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            gridElement.insertAdjacentHTML('beforeend', cardHTML);
        });
    }
});
