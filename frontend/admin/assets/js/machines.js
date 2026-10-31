/**
 * machines.js
 * Manufacturing Manual Intelligence Assistant - Machine Management Controller
 * Handles machine listing, filtering, search, and additions via Django REST API.
 */

'use strict';

document.addEventListener('DOMContentLoaded', () => {
    initMachinesModule();
});

function initMachinesModule() {
    const tableBody = document.getElementById('machines-table-body');
    const searchInput = document.getElementById('machine-search');
    const statusFilter = document.getElementById('machine-status-filter');
    const addMachineForm = document.getElementById('add-machine-form');

    // Load initial machines
    loadMachines();

    // Search and filter listeners
    searchInput?.addEventListener('input', () => filterMachines());
    statusFilter?.addEventListener('change', () => filterMachines());

    // Add Machine Form submission
    if (addMachineForm) {
        addMachineForm.addEventListener('submit', handleAddMachine);
    }
}

/**
 * Fetch and render machines
 */
async function loadMachines() {
    const tableBody = document.getElementById('machines-table-body');
    if (!tableBody) return;

    const res = await window.MMA_API.machines.list();

    if (res.isPendingContract) {
        window.MMA_API.notifyContractPending('machines-notice-container', 'Machine Registry');
    }

    // Default structure for demonstration when backend is pending
    const machines = (res.ok && res.data && Array.isArray(res.data)) ? res.data : [
        {
            id: 'MCH-001',
            name: 'CNC Milling Center 5-Axis',
            model: 'Haas UMC-750',
            serial: 'SN-HAAS-2024-88',
            department: 'Precision Machining',
            status: 'operational',
            manualsCount: 3,
            lastMaintenance: '2026-10-15'
        },
        {
            id: 'MCH-002',
            name: 'Hydraulic Stamping Press 500T',
            model: 'Schuler ABL-500',
            serial: 'SN-SCH-2022-14',
            department: 'Metal Stamping',
            status: 'maintenance',
            manualsCount: 2,
            lastMaintenance: '2026-10-28'
        },
        {
            id: 'MCH-003',
            name: 'Robotic Arc Welding Cell',
            model: 'Fanuc ARC Mate 120iD',
            serial: 'SN-FAN-2025-09',
            department: 'Welding & Assembly',
            status: 'operational',
            manualsCount: 4,
            lastMaintenance: '2026-09-30'
        },
        {
            id: 'MCH-004',
            name: 'Industrial Fiber Laser Cutter 6kW',
            model: 'Trumpf TruLaser 3030',
            serial: 'SN-TRU-2023-42',
            department: 'Fabrication',
            status: 'offline',
            manualsCount: 1,
            lastMaintenance: '2026-10-22'
        }
    ];

    renderMachinesTable(machines);
}

function renderMachinesTable(machines) {
    const tableBody = document.getElementById('machines-table-body');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (machines.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-4 text-muted">
                    <i class="bi bi-inbox fs-3 d-block mb-2"></i>
                    No machines found matching your criteria.
                </td>
            </tr>
        `;
        return;
    }

    machines.forEach((m) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <span class="fw-semibold text-white">${m.id}</span>
            </td>
            <td>
                <div class="fw-medium text-white">${m.name}</div>
                <small class="text-muted">${m.model}</small>
            </td>
            <td><code class="text-info">${m.serial}</code></td>
            <td>${m.department}</td>
            <td>
                <span class="status-pill status-${m.status}">
                    <span class="status-dot-sm me-1"></span>
                    ${m.status}
                </span>
            </td>
            <td>
                <span class="badge bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle">
                    <i class="bi bi-file-earmark-pdf me-1"></i>${m.manualsCount} Manuals
                </span>
            </td>
            <td class="text-end">
                <button class="btn btn-sm btn-outline-light me-1" title="View Linked Manuals">
                    <i class="bi bi-book"></i>
                </button>
                <button class="btn btn-sm btn-outline-light" title="Machine Settings">
                    <i class="bi bi-gear"></i>
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

function filterMachines() {
    // Client-side quick filter
    const searchTerm = (document.getElementById('machine-search')?.value || '').toLowerCase();
    const statusVal = document.getElementById('machine-status-filter')?.value || 'all';

    const rows = document.querySelectorAll('#machines-table-body tr');
    rows.forEach((row) => {
        const text = row.textContent.toLowerCase();
        const matchesSearch = text.includes(searchTerm);
        const matchesStatus = statusVal === 'all' || text.includes(statusVal);
        row.style.display = (matchesSearch && matchesStatus) ? '' : 'none';
    });
}

async function handleAddMachine(e) {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');

    const machineData = {
        name: form.elements['machineName']?.value,
        model: form.elements['machineModel']?.value,
        serial: form.elements['serialNumber']?.value,
        department: form.elements['department']?.value,
        status: form.elements['status']?.value || 'operational'
    };

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Registering...';
    }

    const res = await window.MMA_API.machines.create(machineData);

    if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Register Equipment';
    }

    if (res.ok) {
        // Close modal
        const modalEl = document.getElementById('addMachineModal');
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
        form.reset();
        loadMachines();
    } else {
        alert(res.error || 'Awaiting Django REST API endpoint: POST /api/machines/');
    }
}

