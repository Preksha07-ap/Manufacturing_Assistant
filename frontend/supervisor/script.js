/**
 * Manufacturing Assistant - Supervisor Operations Portal
 * Handles floor telemetry monitoring, incident sign-offs, RAG audit stream, and shift handovers.
 */

// Configuration for Backend Integration
const API_CONFIG = {
  BASE_URL: 'http://localhost:8000/api', // Adjust when backend is running
  ENDPOINTS: {
    MACHINES: '/supervisor/machines',
    INCIDENTS: '/supervisor/incidents',
    SIGN_OFF: '/supervisor/sign-off',
    BROADCAST: '/supervisor/broadcast',
    HANDOVER: '/supervisor/handover',
    REINDEX: '/rag/reindex'
  },
  USE_MOCK_FALLBACK: true
};

// Machine Telemetry Catalog
const SUPERVISOR_MACHINES = {
  'CNC-102': {
    name: 'CNC Milling Station A-102',
    status: 'Warning',
    statusClass: 'bg-warning text-dark',
    temp: '78.4 °C',
    rpm: '5,420 RPM',
    vib: '4.2 mm/s',
    manual: 'Manual-CNC-M102-v4.2.pdf',
    chunks: 248
  },
  'HYD-400': {
    name: 'Hydraulic Press Unit HP-400',
    status: 'Operational',
    statusClass: 'bg-success',
    temp: '52.1 °C',
    rpm: 'Static',
    vib: '0.8 mm/s',
    manual: 'Manual-HP400-Hydraulics-v2.1.pdf',
    chunks: 190
  },
  'ROB-07': {
    name: 'Robotic Welding Arm KUKA-R7',
    status: 'Operational',
    statusClass: 'bg-success',
    temp: '44.3 °C',
    rpm: '3,100 RPM',
    vib: '1.1 mm/s',
    manual: 'Manual-KUKA-R7-Robotics-v3.0.pdf',
    chunks: 310
  },
  'CNV-12': {
    name: 'Packaging Conveyor Line L-12',
    status: 'Maintenance',
    statusClass: 'bg-danger',
    temp: '61.0 °C',
    rpm: '1,200 RPM',
    vib: '3.9 mm/s',
    manual: 'Manual-PackConveyor-L12-v1.8.pdf',
    chunks: 114
  }
};

let activeIncidentsCount = 3;

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initClock();
  setupFilterHandlers();
  setupFormHandlers();
});

// Real-time Clock
function initClock() {
  const clockEl = document.getElementById('liveClock');
  function updateTime() {
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString();
  }
  updateTime();
  setInterval(updateTime, 1000);
}

// Setup Filters & Search
function setupFilterHandlers() {
  const filterBtns = document.querySelectorAll('#filterStatusGroup button');
  const machineCards = document.querySelectorAll('.machine-card-col');
  const searchInput = document.getElementById('machineSearchInput');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filterValue = btn.getAttribute('data-filter');
      applyFilters(filterValue, searchInput ? searchInput.value : '');
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const activeBtn = document.querySelector('#filterStatusGroup button.active');
      const filterValue = activeBtn ? activeBtn.getAttribute('data-filter') : 'all';
      applyFilters(filterValue, e.target.value);
    });
  }
}

function applyFilters(statusFilter, searchText) {
  const query = searchText.toLowerCase().trim();
  const machineCards = document.querySelectorAll('.machine-card-col');

  machineCards.forEach(card => {
    const cardStatus = card.getAttribute('data-status');
    const cardName = (card.getAttribute('data-name') || '').toLowerCase();

    const matchesStatus = (statusFilter === 'all' || cardStatus === statusFilter);
    const matchesSearch = (!query || cardName.includes(query));

    if (matchesStatus && matchesSearch) {
      card.style.display = '';
    } else {
      card.style.display = 'none';
    }
  });
}

// Setup Form Handlers (Sign-Off, Broadcast, Handover)
function setupFormHandlers() {
  // Sign-Off Form
  const signOffForm = document.getElementById('signOffForm');
  if (signOffForm) {
    signOffForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const modalEl = document.getElementById('signOffModal');
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();

      const assetName = document.getElementById('modalTargetAsset').value;
      showSupervisorToast(`Sign-off authorized for ${assetName}. Incident marked resolved.`);
      
      // Update badge count
      decrementIncidentCount();
    });
  }

  // Broadcast Form
  const broadcastForm = document.getElementById('broadcastForm');
  if (broadcastForm) {
    broadcastForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const modalEl = document.getElementById('broadcastModal');
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();

      const target = document.getElementById('broadcastTarget').value;
      const text = document.getElementById('broadcastText').value;
      showSupervisorToast(`Floor broadcast dispatched to [${target}]: "${text.substring(0, 40)}..."`);
    });
  }

  // Shift Handover Form
  const handoverForm = document.getElementById('handoverForm');
  if (handoverForm) {
    handoverForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const notes = document.getElementById('handoverNotes').value;
      const archiveList = document.getElementById('handoverArchiveList');

      if (archiveList) {
        const now = new Date();
        const timeStr = `Today, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        const newItem = document.createElement('div');
        newItem.className = 'list-group-item py-2 border-start border-4 border-primary';
        newItem.innerHTML = `
          <div class="d-flex justify-content-between align-items-center mb-1">
            <strong class="text-primary">Shift 1 (Day) &bull; Lead: Elena Rostova (Published)</strong>
            <span class="text-muted">${timeStr}</span>
          </div>
          <p class="mb-0 text-muted">${escapeHtml(notes)}</p>
        `;
        archiveList.prepend(newItem);
      }

      showSupervisorToast('Shift 1 Handover report published to next shift log.');
    });
  }
}

// Tab Switching Helper
function switchToTab(tabId) {
  const triggerEl = document.getElementById(tabId);
  if (triggerEl) {
    const tabInstance = new bootstrap.Tab(triggerEl);
    tabInstance.show();
  }
}

// Incident Actions
function approveIncident(rowId, assetName) {
  const row = document.getElementById(rowId);
  if (row) {
    row.classList.add('table-success');
    const actionCell = row.cells[6];
    if (actionCell) {
      actionCell.innerHTML = `
        <span class="badge bg-success"><i class="bi bi-check-circle-fill me-1"></i>Approved & Signed</span>
      `;
    }
  }
  decrementIncidentCount();
  showSupervisorToast(`Sign-off approved for ${assetName}. Work order closed.`);
}

function rejectIncident(rowId) {
  const row = document.getElementById(rowId);
  if (row) {
    row.classList.add('table-danger');
    const actionCell = row.cells[6];
    if (actionCell) {
      actionCell.innerHTML = `
        <span class="badge bg-danger"><i class="bi bi-shield-slash me-1"></i>Escalated to Plant Head</span>
      `;
    }
  }
  showSupervisorToast(`Incident escalated to Plant Head Maintenance Operations.`);
}

function decrementIncidentCount() {
  if (activeIncidentsCount > 0) {
    activeIncidentsCount--;
    const badge = document.getElementById('incidentBadgeCount');
    if (badge) badge.textContent = activeIncidentsCount;
  }
}

// Open Sign-Off Modal with Context
function openSignOffModal(assetName, desc) {
  const modalTargetAsset = document.getElementById('modalTargetAsset');
  const modalTargetDesc = document.getElementById('modalTargetDesc');
  if (modalTargetAsset) modalTargetAsset.value = assetName;
  if (modalTargetDesc) modalTargetDesc.value = desc;

  const modalEl = document.getElementById('signOffModal');
  const modal = new bootstrap.Modal(modalEl);
  modal.show();
}

// Open Machine Details Modal
function viewMachineDetails(machineId) {
  const data = SUPERVISOR_MACHINES[machineId];
  if (!data) return;

  document.getElementById('detailMachineName').textContent = data.name;
  
  const statusEl = document.getElementById('detailStatus');
  statusEl.className = `badge ${data.statusClass}`;
  statusEl.textContent = data.status;

  document.getElementById('detailTemp').textContent = data.temp;
  document.getElementById('detailRPM').textContent = data.rpm;
  document.getElementById('detailVib').textContent = data.vib;
  document.getElementById('detailManual').textContent = data.manual;

  const modalEl = document.getElementById('machineDetailsModal');
  const modal = new bootstrap.Modal(modalEl);
  modal.show();
}

// Trigger Manual Re-Indexing Mock
function triggerReindex() {
  showSupervisorToast('Triggered structure-aware RAG re-indexing on all PDF machine manuals...');
}

// Show Toast
function showSupervisorToast(msg) {
  const toastEl = document.getElementById('supervisorToast');
  const msgEl = document.getElementById('supervisorToastMsg');
  if (toastEl && msgEl) {
    msgEl.textContent = msg;
    const toast = new bootstrap.Toast(toastEl, { delay: 4000 });
    toast.show();
  }
}

// Utility: Escape HTML
function escapeHtml(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

