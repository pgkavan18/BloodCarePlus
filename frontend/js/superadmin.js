/**
 * superadmin.js
 * Handles fetching pending hospitals and processing approve/reject PUT requests.
 */

document.addEventListener("DOMContentLoaded", async () => {
    let token = localStorage.getItem("superadmin_token");

    if (!token) {
        // Mock prompt login wrapper simulating an alert box intercept for the project
        const pwd = prompt("Authorized Personnel Only.\nEnter Superadmin Password:");

        if (!pwd) {
            // Cancelled or blank
            window.location.href = "dashboard.html";
            return;
        }

        try {
            const res = await fetch(`${CONFIG.API_BASE_URL}/superadmin/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ password: pwd })
            });

            if (res.ok) {
                const data = await res.json();
                localStorage.setItem("superadmin_token", data.token);
                fetchPendingHospitals();
            } else {
                alert("ACCESS DENIED: Invalid Password");
                window.location.href = "dashboard.html";
            }
        } catch (error) {
            console.error("Login crash", error);
            alert("Could not reach backend API!");
        }
    } else {
        // Token exists, just fetch data
        fetchPendingHospitals();
    }
});

const API_BASE_URL = `${CONFIG.API_BASE_URL}/superadmin`;

// State trackers
const tbody = document.getElementById("hospital-table-body");
const loadingSpinner = document.getElementById("loading-spinner");
const tableContainer = document.getElementById("table-container");
const emptyMessage = document.getElementById("empty-message");
const actionAlert = document.getElementById("action-alert");

// Ensure function is globally accessible so the refresh button can call it
window.fetchPendingHospitals = async function () {
    // Reset UI states
    loadingSpinner.classList.remove("d-none");
    tableContainer.classList.add("d-none");
    emptyMessage.classList.add("d-none");
    actionAlert.classList.add("d-none");

    try {
        // Pass JWT in Authorization header
        const token = localStorage.getItem("superadmin_token");
        const response = await fetch(`${API_BASE_URL}/pending`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (response.status === 401 || response.status === 403) {
            localStorage.removeItem("superadmin_token");
            alert("Session Expired - Please Login Again");
            window.location.reload();
            return;
        }

        if (!response.ok) throw new Error("Could not fetch pending registries.");

        const data = await response.json();
        const pendingHospitals = data.pending;

        loadingSpinner.classList.add("d-none");

        if (!pendingHospitals || pendingHospitals.length === 0) {
            emptyMessage.classList.remove("d-none");
        } else {
            renderTableRows(pendingHospitals);
            tableContainer.classList.remove("d-none");
        }

    } catch (error) {
        console.error("Fetch error:", error);
        showAlert("error", "Error connecting to backend server.");
        loadingSpinner.classList.add("d-none");
    }
}

function renderTableRows(hospitals) {
    tbody.innerHTML = '';

    hospitals.forEach(hospital => {
        // Create an icon representing the role type
        const roleIcon = hospital.role === 'hospital'
            ? '<i class="fa-solid fa-square-h text-primary me-2"></i>'
            : '<i class="fa-solid fa-building text-danger me-2"></i>';

        const formatRole = hospital.role.replace('_', ' ').toUpperCase();

        const tr = document.createElement("tr");
        tr.id = `hospital-row-${hospital.id}`;

        tr.innerHTML = `
            <td class="ps-4 fw-bold align-middle">${hospital.organization_name}</td>
            <td class="text-muted small align-middle">${roleIcon} ${formatRole}</td>
            <td class="align-middle font-monospace text-secondary">${hospital.license_number || 'N/A'}</td>
            <td class="align-middle"><a href="mailto:${hospital.email || ''}" class="text-decoration-none">${hospital.email || 'N/A'}</a></td>
            <td class="text-center pe-4 align-middle">
                <button class="btn btn-sm btn-success fw-bold me-2 shadow-sm" onclick="handleAction(${hospital.id}, 'approve')">
                    <i class="fa-solid fa-check"></i> Approve
                </button>
                <button class="btn btn-sm btn-outline-danger shadow-sm fw-bold" onclick="handleAction(${hospital.id}, 'reject')">
                    <i class="fa-solid fa-xmark"></i> Reject
                </button>
            </td>
        `;

        tbody.appendChild(tr);
    });
}

window.handleAction = async function (hospitalId, actionType) {
    // Determine exact endpoint (PUT /approve/id or PUT /reject/id)
    const endpoint = `${API_BASE_URL}/${actionType}/${hospitalId}`;

    // Disable buttons dynamically to prevent double-clicks
    const row = document.getElementById(`hospital-row-${hospitalId}`);
    const btns = row.querySelectorAll('button');
    btns.forEach(b => { b.disabled = true; });

    try {
        const token = localStorage.getItem("superadmin_token");
        const response = await fetch(endpoint, {
            method: "PUT",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) throw new Error(`Failed to ${actionType} hospital.`);

        const data = await response.json();

        // Show success alert using our helper
        showAlert("success", `${actionType === 'approve' ? 'Approved' : 'Rejected'} successfully!`);

        // Refresh table silently
        fetchPendingHospitals();

    } catch (error) {
        console.error("Action error:", error);
        showAlert("error", `Could not ${actionType} hospital right now.`);
        btns.forEach(b => { b.disabled = false; }); // Re-enable if failure
    }
}

function showAlert(type, message) {
    actionAlert.className = `alert mt-3 ${type === 'success' ? 'alert-success' : 'alert-danger'}`;
    actionAlert.innerHTML = `
        <i class="fa-solid ${type === 'success' ? 'fa-check-circle' : 'fa-circle-exclamation'} me-2"></i> 
        ${message}
    `;
    actionAlert.classList.remove("d-none");

    // Auto hide after 4 seconds
    setTimeout(() => {
        actionAlert.classList.add("d-none");
    }, 4000);
}