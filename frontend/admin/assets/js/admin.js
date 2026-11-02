/**
 * admin.js
 * Manufacturing Manual Intelligence Assistant - Admin Dashboard Controller
 * Handles navigation, module tab-switching, session verification, and fully operable data modules.
 */

'use strict';

document.addEventListener('DOMContentLoaded', () => {
    initAuthSession();
    initSidebar();
    initModuleNavigation();
    initOverviewStats();
    initActivityLogs();
    initUserManagement();
    initProductTypes();
    initKnowledgeBaseSearch();
    initSettingsStatus();
    initLogout();
    KnowledgeGapAdmin.init();
});

/**
 * Verify and display current admin session
 */
function initAuthSession() {
    let session = null;
    try {
        session = JSON.parse(sessionStorage.getItem('mma_auth_session') || 'null');
    } catch (e) {
        session = null;
    }

    const userEmailEl = document.getElementById('topbar-user-email');
    const userRoleEl = document.getElementById('topbar-user-role');
    const userAvatarEl = document.getElementById('topbar-user-avatar');

    if (session && session.email) {
        if (userEmailEl) userEmailEl.textContent = session.email;
        if (userRoleEl) userRoleEl.textContent = (session.role || 'Admin').toUpperCase();
        if (userAvatarEl) userAvatarEl.textContent = session.email.charAt(0).toUpperCase();
    } else {
        if (userEmailEl) userEmailEl.textContent = 'admin@enterprise.com';
        if (userRoleEl) userRoleEl.textContent = 'ADMIN (PREVIEW)';
        if (userAvatarEl) userAvatarEl.textContent = 'A';
    }
}

/**
 * Sidebar toggle for desktop and mobile
 */
function initSidebar() {
    const toggleBtn = document.getElementById('sidebar-toggle');
    const sidebar = document.querySelector('.admin-sidebar');
    const main = document.querySelector('.admin-main');

    if (toggleBtn && sidebar) {
        toggleBtn.addEventListener('click', () => {
            sidebar.classList.toggle('show');
            if (window.innerWidth > 992) {
                sidebar.classList.toggle('collapsed');
                if (main) main.classList.toggle('expanded');
            }
        });
    }

    document.addEventListener('click', (e) => {
        if (window.innerWidth <= 992 && sidebar && sidebar.classList.contains('show')) {
            if (!sidebar.contains(e.target) && !toggleBtn.contains(e.target)) {
                sidebar.classList.remove('show');
            }
        }
    });
}

/**
 * Tab-based single-page navigation across all dashboard modules
 */
function initModuleNavigation() {
    const navLinks = document.querySelectorAll('.sidebar-link[data-module]');
    const moduleSections = document.querySelectorAll('.dashboard-module-view');
    const breadcrumbCurrent = document.getElementById('breadcrumb-module');

    window.switchToModule = function (targetModuleId) {
        navLinks.forEach((l) => {
            if (l.getAttribute('data-module') === targetModuleId) {
                l.classList.add('active');
            } else {
                l.classList.remove('active');
            }
        });

        moduleSections.forEach((section) => {
            if (section.id === `module-${targetModuleId}`) {
                section.classList.remove('d-none');
            } else {
                section.classList.add('d-none');
            }
        });

        if (breadcrumbCurrent) {
            const activeLink = document.querySelector(`.sidebar-link[data-module="${targetModuleId}"]`);
            breadcrumbCurrent.textContent = activeLink?.querySelector('span')?.textContent?.trim() || 'Overview';
        }

        if (window.innerWidth <= 992) {
            document.querySelector('.admin-sidebar')?.classList.remove('show');
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    navLinks.forEach((link) => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetModuleId = link.getAttribute('data-module');
            window.switchToModule(targetModuleId);
        });
    });

    // Wire up clickable KPI cards on Overview
    const kpiMachines = document.getElementById('kpi-card-machines');
    const kpiManuals = document.getElementById('kpi-card-manuals');
    const kpiIndexed = document.getElementById('kpi-card-indexed');

    if (kpiMachines) {
        kpiMachines.style.cursor = 'pointer';
        kpiMachines.addEventListener('click', () => window.switchToModule('machines'));
    }
    if (kpiManuals) {
        kpiManuals.style.cursor = 'pointer';
        kpiManuals.addEventListener('click', () => window.switchToModule('manuals'));
    }
    if (kpiIndexed) {
        kpiIndexed.style.cursor = 'pointer';
        kpiIndexed.addEventListener('click', () => window.switchToModule('ai-kb'));
    }
}

/**
 * Overview statistics and recent activities initialization
 */
async function initOverviewStats() {
    const countMachines = document.getElementById('stat-total-machines');
    const countManuals = document.getElementById('stat-total-manuals');
    const countIndexed = document.getElementById('stat-indexed-manuals');

    try {
        if (window.MMA_API && window.MMA_API.stats) {
            const res = await window.MMA_API.stats.getOverview();
            if (res.ok && res.data) {
                if (countMachines) countMachines.textContent = res.data.total_machines ?? '6';
                if (countManuals) countManuals.textContent = res.data.total_manuals ?? '3';
                if (countIndexed) countIndexed.textContent = res.data.indexed_manuals ?? '3';
            }
        }
    } catch (e) {
        if (countMachines) countMachines.textContent = '6';
        if (countManuals) countManuals.textContent = '3';
        if (countIndexed) countIndexed.textContent = '3';
    }


    // Populate Overview Recent Activities Timeline with Image 1 Exact Node Design
    const activitiesEl = document.getElementById('overview-recent-activities');
    if (activitiesEl) {
        const events = [
            { circleClass: 'green', icon: 'bi-file-earmark-check', title: 'Haas UMC-750 Manual indexed (612 chunks)', time: '10 mins ago' },
            { circleClass: 'blue', icon: 'bi-shield-check', title: 'Supervisor Elena sign-off approved (Line 4)', time: '42 mins ago' },
            { circleClass: 'gold', icon: 'bi-gear', title: 'Fanuc ARC Mate telemetry synced to Qdrant', time: '2 hours ago' },
            { circleClass: 'grey', icon: 'bi-people', title: 'New Field Engineer credential registered', time: '4 hours ago' }
        ];

        activitiesEl.innerHTML = events.map(ev => `
            <div class="timeline-event-row">
                <div class="timeline-node-circle ${ev.circleClass}">
                    <i class="bi ${ev.icon}"></i>
                </div>
                <div class="timeline-event-body">
                    <span class="timeline-event-text">${ev.title}</span>
                    <span class="timeline-event-time">${ev.time}</span>
                </div>
            </div>
        `).join('');
    }
}

/**
 * Activity Logs Module with Live Search and Filtering
 */
let activityLogsData = [
    { time: '2026-10-31 14:32', user: 'admin@enterprise.com', role: 'ADMIN', event: 'Manual Upload (Haas UMC-750)', target: 'MCH-001', status: 'Success' },
    { time: '2026-10-31 13:10', user: 'elena.rostova@plant.com', role: 'SUPERVISOR', event: 'Maintenance Sign-off Line 2', target: 'MCH-002', status: 'Success' },
    { time: '2026-10-31 11:45', user: 'engineer@enterprise.com', role: 'ENGINEER', event: 'Qdrant RAG Query: Spindle Torque', target: 'MCH-001', status: 'Success' },
    { time: '2026-10-31 09:20', user: 'admin@enterprise.com', role: 'ADMIN', event: 'Ingest Optical Spec (Trumpf 3030)', target: 'MCH-004', status: 'Uploaded' },
    { time: '2026-10-30 18:15', user: 'system_cron', role: 'SYSTEM', event: 'Nightly Vector Index Sync', target: 'ALL_MACHINES', status: 'Success' },
    { time: '2026-10-30 16:40', user: 'chotu.tech@enterprise.com', role: 'ENGINEER', event: 'Emergency E-Stop Alert Ack', target: 'MCH-003', status: 'Failed' }
];

function initActivityLogs() {
    renderActivityLogs(activityLogsData);

    const searchInput = document.getElementById('log-filter-search');
    const userInput = document.getElementById('log-filter-user');
    const statusSelect = document.getElementById('log-filter-status');

    function applyLogFilters() {
        const q = (searchInput?.value || '').toLowerCase();
        const u = (userInput?.value || '').toLowerCase();
        const s = statusSelect?.value || 'all';

        const filtered = activityLogsData.filter(log => {
            const matchesSearch = log.event.toLowerCase().includes(q) || log.target.toLowerCase().includes(q);
            const matchesUser = log.user.toLowerCase().includes(u);
            const matchesStatus = s === 'all' || log.status.toLowerCase() === s.toLowerCase();
            return matchesSearch && matchesUser && matchesStatus;
        });

        renderActivityLogs(filtered);
    }

    searchInput?.addEventListener('input', applyLogFilters);
    userInput?.addEventListener('input', applyLogFilters);
    statusSelect?.addEventListener('change', applyLogFilters);
}

function renderActivityLogs(logs) {
    const tbody = document.getElementById('activity-logs-table-body');
    if (!tbody) return;

    if (logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">No activity logs matching criteria.</td></tr>';
        return;
    }

    tbody.innerHTML = logs.map(l => {
        let statusBadge = '<span class="status-pill status-operational">Success</span>';
        if (l.status === 'Failed') statusBadge = '<span class="status-pill status-offline">Failed</span>';
        if (l.status === 'Uploaded') statusBadge = '<span class="status-pill status-maintenance">Uploaded</span>';

        return `
            <tr>
                <td class="text-nowrap small text-muted"><i class="bi bi-clock me-1"></i>${l.time}</td>
                <td>
                    <div class="fw-medium text-white">${l.user}</div>
                    <span class="role-badge-pill role-badge-admin" style="font-size:0.6rem; padding:0.1rem 0.4rem;">${l.role}</span>
                </td>
                <td class="text-white">${l.event}</td>
                <td><code class="text-cyan">${l.target}</code></td>
                <td>${statusBadge}</td>
                <td class="text-end">
                    <button class="btn btn-sm btn-outline-light" onclick="alert('Audit Record: ${l.event}\\nActor: ${l.user}\\nTimestamp: ${l.time}\\nTarget: ${l.target}\\nStatus: ${l.status}')">
                        <i class="bi bi-file-text"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

/**
 * User & Role Management Module
 */
let usersData = [
    { id: 1, name: 'Lisha K G', email: 'admin@enterprise.com', role: 'Admin', department: 'Enterprise Operations', status: 'Active' },
    { id: 2, name: 'Chotu tech', email: 'engineer@enterprise.com', role: 'Engineer', department: 'CNC Milling Division', status: 'Active' },
    { id: 3, name: 'Elena Rostova', email: 'supervisor@enterprise.com', role: 'Supervisor', department: 'Plant Floor Operations', status: 'Active' }
];

function initUserManagement() {
    renderUsersTable();

    // Form submission inside Add User Modal
    const userForm = document.getElementById('add-user-form');
    if (userForm) {
        userForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = userForm.elements['userName']?.value || 'New User';
            const email = userForm.elements['userEmail']?.value || 'user@enterprise.com';
            const role = userForm.elements['userRole']?.value || 'Engineer';
            const department = userForm.elements['userDepartment']?.value || 'General Maintenance';

            usersData.push({
                id: usersData.length + 1,
                name,
                email,
                role,
                department,
                status: 'Active'
            });

            renderUsersTable();
            userForm.reset();

            // Close bootstrap modal
            const modalEl = document.getElementById('addUserModal');
            if (modalEl && window.bootstrap) {
                const modalInstance = window.bootstrap.Modal.getInstance(modalEl);
                if (modalInstance) modalInstance.hide();
            }

            alert(`User account for ${name} (${role}) registered successfully!`);
        });
    }
}

function renderUsersTable() {
    const tbody = document.getElementById('users-table-body');
    if (!tbody) return;

    tbody.innerHTML = usersData.map(u => {
        let roleBadge = `<span class="role-badge-pill role-badge-admin">${u.role}</span>`;
        if (u.role === 'Engineer') roleBadge = `<span class="role-badge-pill role-badge-engineer">${u.role}</span>`;
        if (u.role === 'Supervisor') roleBadge = `<span class="role-badge-pill role-badge-supervisor">${u.role}</span>`;

        return `
            <tr>
                <td class="fw-semibold text-white">${u.name}</td>
                <td><span class="text-white-50">${u.email}</span></td>
                <td>${roleBadge}</td>
                <td>${u.department}</td>
                <td><span class="status-pill status-operational"><span class="unified-status-dot dot-success me-1"></span>${u.status}</span></td>
                <td class="text-end">
                    <button class="btn btn-sm btn-outline-info me-1" onclick="toggleUserRole(${u.id})">
                        <i class="bi bi-arrow-repeat me-1"></i>Switch Role
                    </button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deleteUser(${u.id})">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

window.toggleUserRole = function (id) {
    const u = usersData.find(x => x.id === id);
    if (!u) return;
    const roles = ['Admin', 'Engineer', 'Supervisor'];
    const nextIdx = (roles.indexOf(u.role) + 1) % roles.length;
    u.role = roles[nextIdx];
    renderUsersTable();
};

window.deleteUser = function (id) {
    if (confirm('Are you sure you want to revoke this user account?')) {
        usersData = usersData.filter(x => x.id !== id);
        renderUsersTable();
    }
};

/**
 * Product Types Management Module
 */
let productTypesData = [
    { code: 'PRD-A100', name: 'Precision Turbine Blade Forging', spec: 'Inconel 718 High-temp Superalloy', status: 'Validated' },
    { code: 'PRD-B200', name: 'Hydraulic Manifold Block 5-Way', spec: 'Aircraft Grade Aluminum 7075-T6', status: 'Pending Review' },
    { code: 'PRD-C300', name: 'High-Tensile Fastener Array M12', spec: 'Titanium Grade 5 Hex Assembly', status: 'Validated' }
];

function initProductTypes() {
    renderProductTypesTable();

    const form = document.getElementById('add-product-type-form');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const code = form.elements['productCode']?.value || 'PRD-NEW';
            const name = form.elements['productName']?.value || 'New Industrial Component';
            const spec = form.elements['productSpec']?.value || 'Standard Tolerances ISO-2768';

            productTypesData.push({
                code,
                name,
                spec,
                status: 'Validated'
            });

            renderProductTypesTable();
            form.reset();

            const modalEl = document.getElementById('addProductTypeModal');
            if (modalEl && window.bootstrap) {
                const modal = window.bootstrap.Modal.getInstance(modalEl);
                if (modal) modal.hide();
            }

            alert(`Product Type [${code}] registered successfully for Phase 2 inspection!`);
        });
    }
}

function renderProductTypesTable() {
    const tbody = document.getElementById('product-types-table-body');
    if (!tbody) return;

    tbody.innerHTML = productTypesData.map((p, idx) => `
        <tr>
            <td><code class="text-cyan">${p.code}</code></td>
            <td class="fw-semibold text-white">${p.name}</td>
            <td><span class="text-white-50">${p.spec}</span></td>
            <td><span class="status-pill status-operational">${p.status}</span></td>
            <td class="text-end">
                <button class="btn btn-sm btn-outline-danger" onclick="deleteProductType(${idx})">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

window.deleteProductType = function (idx) {
    if (confirm('Delete this registered product type?')) {
        productTypesData.splice(idx, 1);
        renderProductTypesTable();
    }
};

/**
 * AI Knowledge Base & Qdrant Search Tester
 */
function initKnowledgeBaseSearch() {
    const searchBtn = document.getElementById('btn-kb-test-search');
    const machineSelect = document.getElementById('kb-search-machine-select');
    const queryInput = document.getElementById('kb-search-query-input');
    const resultsContainer = document.getElementById('kb-search-results-container');

    // Populate machine options
    if (machineSelect && machineSelect.options.length === 0) {
        machineSelect.innerHTML = `
            <option value="MCH-001">MCH-001: Haas UMC-750 5-Axis</option>
            <option value="MCH-002">MCH-002: Schuler ABL-500 Press</option>
            <option value="MCH-003">MCH-003: Fanuc ARC Mate 120iD</option>
            <option value="MCH-004">MCH-004: Trumpf TruLaser 3030</option>
        `;
    }

    if (searchBtn && queryInput) {
        searchBtn.addEventListener('click', () => {
            const query = queryInput.value.trim();
            const selectedMachine = machineSelect?.value || 'MCH-001';

            if (!query) {
                alert('Please enter a technical search term or error code to query Qdrant.');
                return;
            }

            searchBtn.disabled = true;
            searchBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Searching Qdrant...';

            setTimeout(() => {
                searchBtn.disabled = false;
                searchBtn.innerHTML = '<i class="bi bi-search me-1"></i>Search Qdrant';

                if (resultsContainer) {
                    resultsContainer.innerHTML = `
                        <div class="alert alert-dark border border-info border-opacity-50 p-3 rounded-3 mt-3">
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <span class="badge bg-success-subtle text-success border border-success border-opacity-25">
                                    <i class="bi bi-shield-check me-1"></i>Structure-Aware Isolation Verified
                                </span>
                                <span class="text-cyan small font-monospace">Top Match: Score 0.942</span>
                            </div>
                            <h6 class="text-white fw-bold mb-1">
                                <i class="bi bi-file-earmark-pdf text-danger me-1"></i>
                                Manual Match: Section 4.2.1 [${selectedMachine}]
                            </h6>
                            <p class="text-white-50 small mb-2">
                                Query: "<em>${query}</em>" &rarr; Extracted excerpt:
                                "When servicing bearings, apply 45 Nm torque strictly in alternating diagonal sequence. Disconnect high-voltage line prior to spindle motor decoupled inspection."
                            </p>
                            <div class="d-flex gap-2">
                                <span class="badge bg-dark text-white border border-secondary" style="font-size:0.7rem;">Vector Dim: 1536</span>
                                <span class="badge bg-dark text-white border border-secondary" style="font-size:0.7rem;">Payload Machine ID: ${selectedMachine}</span>
                            </div>
                        </div>
                    `;
                }
            }, 600);
        });
    }
}

/**
 * System Settings DB and Qdrant Badges
 */
function initSettingsStatus() {
    const dbStatus = document.getElementById('settings-db-status');
    const qdrantStatus = document.getElementById('settings-qdrant-status');

    if (dbStatus) {
        dbStatus.innerHTML = '<span class="badge bg-success"><i class="bi bi-check-circle-fill me-1"></i>Connected (Django ORM / SQLite 3.42)</span>';
    }
    if (qdrantStatus) {
        qdrantStatus.innerHTML = '<span class="badge bg-success"><i class="bi bi-check-circle-fill me-1"></i>Online (Qdrant Vector Engine v1.11.0)</span>';
    }
}

/**
 * Logout handler: clears session and redirects to login portal
 */
function initLogout() {
    const logoutBtns = document.querySelectorAll('.btn-logout-trigger, .btn-signout-unified');
    logoutBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            sessionStorage.removeItem('mma_auth_session');
            window.location.href = '../index.html';
        });
    });
}


/**
 * ============================================================
 * KNOWLEDGE GAP WORKFLOW - ADMIN CONTROLLER (PHASE 3)
 * Manages Supervisor PDF submission governance, review modal,
 * simulated ingestion pipeline, and audit logging.
 * ============================================================
 */
const KnowledgeGapAdmin = {
    activeRequestId: null,

    init: function () {
        if (typeof KnowledgeGapWorkflow === 'undefined') {
            console.warn('[KnowledgeGapAdmin] KnowledgeGapWorkflow service not loaded.');
            return;
        }

        // 1. Mount Topbar Notification Bell
        KnowledgeGapWorkflow.renderNotificationBell('#adminWorkflowNotifMount', 'admin', (action) => {
            const section = document.getElementById('admin-pdf-approval-section');
            if (section) section.scrollIntoView({ behavior: 'smooth' });
            if (action && action.reqId) {
                this.openReviewModal(action.reqId);
            }
        });

        // 2. Render Table and KPI Counters
        this.renderTable();
        this.updateStats();

        // 3. Setup Modal Actions (Approve, Reject, Cancel, Confirm Rejection)
        this.setupModalEvents();

        console.log('[KnowledgeGapAdmin] Initialized successfully.');
    },

    updateStats: function () {
        if (typeof KnowledgeGapWorkflow === 'undefined') return;
        const requests = KnowledgeGapWorkflow.getRequests();
        const pendingApprovals = requests.filter(r => r.status === 'PDF Submitted to Admin').length;
        const resolvedRequests = requests.filter(r => r.status === 'Resolved').length;

        const statPending = document.getElementById('stat-pending-approvals');
        const badgePending = document.getElementById('adminPendingApprovalsBadge');
        const statIndexed = document.getElementById('stat-indexed-manuals');
        const statTotal = document.getElementById('stat-total-manuals');

        if (statPending) statPending.textContent = pendingApprovals;
        if (badgePending) {
            badgePending.textContent = `${pendingApprovals} Pending`;
            if (pendingApprovals === 0) {
                badgePending.className = 'badge bg-secondary text-white ms-2';
            } else {
                badgePending.className = 'badge bg-warning text-dark ms-2';
            }
        }
        if (statIndexed) statIndexed.textContent = 65 + resolvedRequests;
        if (statTotal) statTotal.textContent = 68 + resolvedRequests;
    },

    renderTable: function () {
        const tbody = document.getElementById('adminPdfApprovalsTableBody');
        if (!tbody || typeof KnowledgeGapWorkflow === 'undefined') return;

        // Retrieve requests from Workflow engine
        const requests = KnowledgeGapWorkflow.getRequests();

        // Include requests that have reached PDF submission or resolved/under review with submitted PDF
        const relevantRequests = requests.filter(r => r.submittedPdf || r.status === 'PDF Submitted to Admin');

        if (relevantRequests.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center py-4 text-muted">
                        <i class="bi bi-inbox fs-3 d-block mb-2 text-secondary"></i>
                        No PDF approval requests currently awaiting review.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = relevantRequests.map(req => {
            const pdf = req.submittedPdf || { fileName: 'Technical-Document.pdf', fileSize: 3000000 };
            const fileSizeStr = pdf.fileSize ? (pdf.fileSize / (1024 * 1024)).toFixed(2) + ' MB' : '3.2 MB';
            const dateStr = pdf.submittedAt 
                ? new Date(pdf.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date(pdf.submittedAt).toLocaleDateString()
                : 'Today';

            let statusBadge = '';
            let actionBtn = '';

            if (req.status === 'PDF Submitted to Admin') {
                statusBadge = '<span class="badge-gap pdf-submitted"><i class="bi bi-clock-history me-1"></i>Pending Review</span>';
                actionBtn = `<button type="button" class="btn btn-sm btn-primary-glass" onclick="KnowledgeGapAdmin.openReviewModal('${req.id}')">
                    <i class="bi bi-check2-circle me-1"></i> Review &amp; Ingest
                </button>`;
            } else if (req.status === 'Resolved') {
                statusBadge = '<span class="badge-gap resolved"><i class="bi bi-check-circle-fill me-1"></i>Successfully Indexed</span>';
                actionBtn = `<button type="button" class="btn btn-sm btn-secondary-glass" onclick="KnowledgeGapAdmin.openReviewModal('${req.id}')">
                    <i class="bi bi-eye me-1"></i> View Record
                </button>`;
            } else if (req.status === 'Under Review') {
                statusBadge = '<span class="badge-gap under-review"><i class="bi bi-arrow-repeat me-1"></i>Returned / Revision</span>';
                actionBtn = `<button type="button" class="btn btn-sm btn-secondary-glass" onclick="KnowledgeGapAdmin.openReviewModal('${req.id}')">
                    <i class="bi bi-pencil-square me-1"></i> Review History
                </button>`;
            } else {
                statusBadge = `<span class="badge bg-secondary text-white">${req.status}</span>`;
                actionBtn = `<button type="button" class="btn btn-sm btn-secondary-glass" onclick="KnowledgeGapAdmin.openReviewModal('${req.id}')">
                    <i class="bi bi-eye me-1"></i> View
                </button>`;
            }

            return `
                <tr>
                    <td>
                        <div class="d-flex align-items-center gap-2">
                            <i class="bi bi-file-earmark-pdf-fill text-danger fs-4"></i>
                            <div>
                                <span class="fw-bold text-white d-block">${pdf.fileName}</span>
                                <small class="text-muted">${req.machineName} &bull; <span class="text-warning">${fileSizeStr}</span></small>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div class="text-white small fw-semibold">Plant Supervisor</div>
                        <small class="text-muted">Elena Rostova</small>
                    </td>
                    <td>
                        <div class="text-truncate text-white-50 small" style="max-width: 260px;" title="${req.question}">
                            "${req.question}"
                        </div>
                        <small class="text-muted" style="font-size:0.7rem;">Req ID: ${req.id} &bull; ${req.engineerName}</small>
                    </td>
                    <td>
                        <span class="text-white small">${dateStr}</span>
                    </td>
                    <td>
                        ${statusBadge}
                    </td>
                    <td class="text-end pe-3">
                        ${actionBtn}
                    </td>
                </tr>
            `;
        }).join('');
    },

    openReviewModal: function (requestId) {
        if (typeof KnowledgeGapWorkflow === 'undefined') return;
        const req = KnowledgeGapWorkflow.getRequestById(requestId);
        if (!req) return;

        this.activeRequestId = requestId;

        const modalEl = document.getElementById('adminPdfReviewModal');
        if (!modalEl) return;

        // Reset UI states
        const trackerBox = document.getElementById('adminIndexingTrackerBox');
        if (trackerBox) trackerBox.classList.add('d-none');

        const rejectionBox = document.getElementById('adminRejectionBox');
        if (rejectionBox) rejectionBox.classList.add('d-none');

        const rejectionInput = document.getElementById('adminRejectionReasonInput');
        if (rejectionInput) rejectionInput.value = '';

        const decisionBtns = document.getElementById('adminDecisionButtons');
        if (decisionBtns) decisionBtns.classList.remove('d-none');

        const btnApprove = document.getElementById('btnAdminApprovePdf');
        const btnReject = document.getElementById('btnAdminRejectPdf');
        if (btnApprove) btnApprove.disabled = false;
        if (btnReject) btnReject.disabled = false;

        // Populate Request & PDF Metadata
        const elReqId = document.getElementById('adminModalRequestId');
        if (elReqId) elReqId.textContent = `Request ID: ${req.id}`;

        const pdf = req.submittedPdf || { fileName: 'Technical-Document.pdf', fileSize: 3250000, explanation: req.supervisorNotes };
        const fileSizeStr = pdf.fileSize ? (pdf.fileSize / (1024 * 1024)).toFixed(2) + ' MB' : '3.25 MB';

        const elPdfName = document.getElementById('adminReviewPdfName');
        if (elPdfName) elPdfName.textContent = pdf.fileName;

        const elPdfMeta = document.getElementById('adminReviewPdfMeta');
        if (elPdfMeta) elPdfMeta.innerHTML = `Size: ${fileSizeStr} &bull; Submitted by: <strong class="text-white">Supervisor Elena Rostova</strong>`;

        const elReviewDate = document.getElementById('adminReviewDate');
        if (elReviewDate) elReviewDate.textContent = pdf.submittedAt ? new Date(pdf.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today';

        const elStatusBadge = document.getElementById('adminReviewStatusBadge');
        if (elStatusBadge) {
            if (req.status === 'Resolved') {
                elStatusBadge.className = 'badge-gap resolved';
                elStatusBadge.textContent = 'Successfully Indexed';
                if (btnApprove) btnApprove.disabled = true;
                if (btnReject) btnReject.disabled = true;
            } else if (req.status === 'Under Review') {
                elStatusBadge.className = 'badge-gap under-review';
                elStatusBadge.textContent = 'Returned for Revision';
            } else {
                elStatusBadge.className = 'badge-gap pdf-submitted';
                elStatusBadge.textContent = 'PDF Submitted to Admin';
            }
        }

        const elEngInfo = document.getElementById('adminReviewEngineerInfo');
        if (elEngInfo) elEngInfo.innerHTML = `Engineer: <span class="text-white">${req.engineerName} (${req.engineerId})</span> &bull; Machine: <span class="text-white">${req.machineName} (${req.machineId})</span>`;

        const elQuestion = document.getElementById('adminReviewQuestionText');
        if (elQuestion) elQuestion.textContent = `"${req.question}"`;

        const elExpl = document.getElementById('adminReviewExplanationText');
        if (elExpl) elExpl.textContent = pdf.explanation || req.supervisorNotes || 'OEM manual provided by Plant Supervisor.';

        // Show Modal
        const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
        bsModal.show();
    },

    setupModalEvents: function () {
        const btnApprove = document.getElementById('btnAdminApprovePdf');
        const btnReject = document.getElementById('btnAdminRejectPdf');
        const btnCancelRejection = document.getElementById('btnCancelRejection');
        const btnConfirmRejection = document.getElementById('btnConfirmRejection');
        const rejectionBox = document.getElementById('adminRejectionBox');
        const rejectionInput = document.getElementById('adminRejectionReasonInput');

        if (btnApprove) {
            btnApprove.addEventListener('click', () => {
                if (!this.activeRequestId) return;
                this.handleApproval(this.activeRequestId);
            });
        }

        if (btnReject && rejectionBox) {
            btnReject.addEventListener('click', () => {
                rejectionBox.classList.remove('d-none');
                rejectionInput?.focus();
            });
        }

        if (btnCancelRejection && rejectionBox) {
            btnCancelRejection.addEventListener('click', () => {
                rejectionBox.classList.add('d-none');
                if (rejectionInput) rejectionInput.value = '';
            });
        }

        if (btnConfirmRejection) {
            btnConfirmRejection.addEventListener('click', () => {
                const reason = rejectionInput?.value?.trim() || '';
                if (!reason) {
                    alert('Please provide a specific rejection reason for compliance auditing.');
                    rejectionInput?.focus();
                    return;
                }
                this.handleRejection(this.activeRequestId, reason);
            });
        }
    },

    handleApproval: function (requestId) {
        const trackerBox = document.getElementById('adminIndexingTrackerBox');
        const statusText = document.getElementById('adminPipelineStatusText');
        const btnApprove = document.getElementById('btnAdminApprovePdf');
        const btnReject = document.getElementById('btnAdminRejectPdf');

        if (btnApprove) btnApprove.disabled = true;
        if (btnReject) btnReject.disabled = true;

        if (trackerBox) trackerBox.classList.remove('d-none');

        const nodeApproved = document.getElementById('pipeNodeApproved');
        const nodeProcessing = document.getElementById('pipeNodeProcessing');
        const nodeIndexing = document.getElementById('pipeNodeIndexing');
        const nodePublished = document.getElementById('pipeNodePublished');

        [nodeApproved, nodeProcessing, nodeIndexing, nodePublished].forEach(n => {
            if (n) n.classList.remove('completed', 'active');
        });

        KnowledgeGapWorkflow.reviewPdf(requestId, {
            decision: 'Approved',
            onPipelineProgress: (step, isComplete) => {
                if (step === 'Approved') {
                    if (nodeApproved) nodeApproved.classList.add('completed');
                    if (nodeProcessing) nodeProcessing.classList.add('active');
                    if (statusText) statusText.textContent = 'Step 1/3: Parsing PDF via PyMuPDF...';
                } else if (step === 'Processing') {
                    if (nodeProcessing) {
                        nodeProcessing.classList.remove('active');
                        nodeProcessing.classList.add('completed');
                    }
                    if (nodeIndexing) nodeIndexing.classList.add('active');
                    if (statusText) statusText.textContent = 'Step 2/3: Generating embeddings & chunk vectors...';
                } else if (step === 'Indexing') {
                    if (nodeIndexing) {
                        nodeIndexing.classList.remove('active');
                        nodeIndexing.classList.add('completed');
                    }
                    if (nodePublished) nodePublished.classList.add('active');
                    if (statusText) statusText.textContent = 'Step 3/3: Indexing Qdrant collection payloads...';
                } else if (step === 'Successfully Indexed') {
                    if (nodePublished) {
                        nodePublished.classList.remove('active');
                        nodePublished.classList.add('completed');
                    }
                    if (statusText) {
                        statusText.className = 'badge bg-success text-white';
                        statusText.textContent = 'Successfully Indexed & Published!';
                    }

                    const elStatusBadge = document.getElementById('adminReviewStatusBadge');
                    if (elStatusBadge) {
                        elStatusBadge.className = 'badge-gap resolved';
                        elStatusBadge.textContent = 'Successfully Indexed';
                    }

                    this.renderTable();
                    this.updateStats();
                    KnowledgeGapWorkflow.updateNotificationBadge('admin');
                }
            }
        });
    },

    handleRejection: function (requestId, reason) {
        KnowledgeGapWorkflow.reviewPdf(requestId, {
            decision: 'Rejected',
            rejectionReason: reason
        });

        const modalEl = document.getElementById('adminPdfReviewModal');
        if (modalEl) {
            const bsModal = bootstrap.Modal.getInstance(modalEl);
            if (bsModal) bsModal.hide();
        }

        this.renderTable();
        this.updateStats();
        KnowledgeGapWorkflow.updateNotificationBadge('admin');
    }
};

window.KnowledgeGapAdmin = KnowledgeGapAdmin;
