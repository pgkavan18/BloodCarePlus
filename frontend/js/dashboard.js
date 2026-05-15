/**
 * dashboard.js
 * Handles fetching dynamic blood request data from the Flask API and injecting it into the HTML UI.
 */

document.addEventListener("DOMContentLoaded", () => {
    // API URL where our Flask backend is listening
    const API_URL = `${CONFIG.API_BASE_URL}/active_requests`;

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
                renderAnalyticsChart(requests);
                gridElement.classList.remove("d-none");
            }

        } catch (error) {
            console.error("Error fetching blood requests:", error);
            // Hide spinner and show error UI
            loadingElement.classList.add("d-none");
            errorElement.classList.remove("d-none");
        }
    }

    let chartInstance = null;
    function renderAnalyticsChart(requests) {
        const ctx = document.getElementById('bloodChart');
        if (!ctx) return;

        // Aggregate units needed by blood type
        const requiredGroups = {};
        requests.forEach(r => {
            requiredGroups[r.required_blood_group] = (requiredGroups[r.required_blood_group] || 0) + r.units_needed;
        });

        if (chartInstance) { chartInstance.destroy(); }

        chartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: Object.keys(requiredGroups),
                datasets: [{
                    label: 'Units Needed',
                    data: Object.values(requiredGroups),
                    backgroundColor: 'rgba(220, 53, 69, 0.7)', // Bootstrap Danger color
                    borderColor: 'rgb(220, 53, 69)',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1 }
                    }
                }
            }
        });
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

            // Notification element for matching donors
            let donorNotification = "";
            if (req.matching_donors_count > 0) {
                donorNotification = `
                    <div class="alert alert-success mt-2 py-2 mb-0 border-success shadow-sm">
                        <i class="fa-solid fa-bell text-success me-2"></i>
                        <strong>${req.matching_donors_count} matching donor(s)</strong> found!
                    </div>
                `;
            } else {
                donorNotification = `
                    <div class="alert alert-secondary mt-2 py-2 mb-0 border-secondary shadow-sm" style="font-size: 0.9em;">
                        <i class="fa-solid fa-info-circle text-secondary me-1"></i> No matching donors yet.
                    </div>
                `;
            }

            // Create the HTML template literal for a Bootstrap card
            const cardHTML = `
                <div class="col">
                    <div class="card h-100 shadow-sm border-0 border-top border-danger border-4">
                        <div class="card-body d-flex flex-column">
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
                            
                            ${donorNotification}
                            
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