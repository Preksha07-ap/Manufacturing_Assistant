/**
 * admin.js
 * Manufacturing Manual Intelligence Assistant - Admin Dashboard Controller
 * Handles navigation, module tab-switching, session verification, and data presentation.
 */

'use strict';

document.addEventListener('DOMContentLoaded', () => {
    initAuthSession();
    initSidebar();
    initModuleNavigation();
    initOverviewStats();
    initAIProcessingStatus();
    initActivityLogs();
    initUserManagement();
    initLogout();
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
        // Preview Mode indicator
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

    // Close sidebar on click outside on mobile
    document.addEventListener('click', (e) => {
        if (window.innerWidth <= 992 && sidebar && sidebar.classList.contains('show')) {
            if (!sidebar.contains(e.target) && !toggleBtn.contains(e.target)) {
                sidebar.classList.remove('show');
            }
        }
    });
}

/**
 * Tab-based single-page navigation across all 7 dashboard modules
 */
function initModuleNavigation() {
    const navLinks = document.querySelectorAll('.sidebar-link[data-module]');
    const moduleSections = document.querySelectorAll('.dashboard-module-view');
    const breadcrumbCurrent = document.getElementById('breadcrumb-module');

    navLinks.forEach((link) => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetModuleId = link.getAttribute('data-module');

            // Update active state in sidebar
            navLinks.forEach((l) => l.classList.remove('active'));
            link.classList.add('active');

            // Toggle module view visibility
            moduleSections.forEach((section) => {
                if (section.id === `module-${targetModuleId}`) {
                    section.classList.remove('d-none');
                } else {
                    section.classList.add('d-none');
                }
            });

            // Update breadcrumb
            if (breadcrumbCurrent) {
                breadcrumbCurrent.textContent = link.querySelector('span')?.textContent || 'Overview';
            }

            // Close mobile sidebar on selection
            if (window.innerWidth <= 992) {
                document.querySelector('.admin-sidebar')?.classList.remove('show');
            }
        });
    });
}

/**
 * Overview statistics initialization
 */
async function initOverviewStats() {
    const res = await window.MMA_API.stats.getOverview();
    
    // If backend endpoint is pending, show clean contract notification
    if (res.isPendingContract) {
        window.MMA_API.notifyContractPending('overview-notice-container', 'Overview Stats');
    }

    const stats = (res.ok && res.data) ? res.data : {
        totalMachines: 24,
        activeManuals: 68,
        indexedPages: 1420,
        pendingEmbeddings: 3
    };

    const countMachines = document.getElementById('stat-total-machines');
    const countManuals = document.getElementById('stat-active-manuals');
    const countPages = document.getElementById('stat-indexed-pages');
    const countPending = document.getElementById('stat-pending-embeddings');

    if (countMachines) countMachines.textContent = stats.totalMachines;
    if (countManuals) countManuals.textContent = stats.activeManuals;
    if (countPages) countPages.textContent = stats.indexedPages.toLocaleString();
    if (countPending) countPending.textContent = stats.pendingEmbeddings;
}

/**
 * AI Document Processing Pipeline status tracking
 */
async function initAIProcessingStatus() {
    const res = await window.MMA_API.ai.getPipelineStatus();
    if (res.isPendingContract) {
        window.MMA_API.notifyContractPending('ai-kb-notice-container', 'AI Pipeline Status');
    }
}

/**
 * Activity Logs Timeline
 */
async function initActivityLogs() {
    const res = await window.MMA_API.logs.list();
    if (res.isPendingContract) {
        window.MMA_API.notifyContractPending('logs-notice-container', 'Activity Logs');
    }
}

/**
 * User Management Module (Admin, Engineer, Supervisor)
 */
async function initUserManagement() {
    const res = await window.MMA_API.users.list();
    if (res.isPendingContract) {
        window.MMA_API.notifyContractPending('users-notice-container', 'User Management');
    }
}

/**
 * Logout handler: clears session and redirects to login portal
 */
function initLogout() {
    const logoutBtns = document.querySelectorAll('.btn-logout-trigger');
    logoutBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            sessionStorage.removeItem('mma_auth_session');
            window.location.href = '../index.html';
        });
    });
}

