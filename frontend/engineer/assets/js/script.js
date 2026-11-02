/**
 * =========================================================================
 * Manufacturing Assistant - Field Engineer Dashboard
 * File: script.js
 * Framework: Vanilla JavaScript (ES6+) & Bootstrap 5
 * =========================================================================
 */

// =========================================================================
// DJANGO REST API INTEGRATION CONFIGURATION
// =========================================================================
// When the Django backend and AI engine are deployed, configure the base
// API URL and toggle USE_DJANGO_BACKEND to true.
const DJANGO_API_CONFIG = {
  // DJANGO REST API INTEGRATION POINT: Update with Django server URL (e.g. http://127.0.0.1:8000)
  BASE_URL: 'http://127.0.0.1:8000/api',
  ENDPOINTS: {
    // DJANGO REST API INTEGRATION POINT: GET /api/machines/
    GET_MACHINES: '/machines/',
    // DJANGO REST API INTEGRATION POINT: POST /api/ai/query/
    ASK_AI: '/ai/query/',
    // DJANGO REST API INTEGRATION POINT: GET /api/queries/history/
    GET_HISTORY: '/queries/history/',
    // DJANGO REST API INTEGRATION POINT: DELETE /api/queries/history/
    CLEAR_HISTORY: '/queries/history/clear/'
  },
  // Set to true once Django endpoints are live:
  USE_DJANGO_BACKEND: false,
  REQUEST_TIMEOUT_MS: 10000
};

// =========================================================================
// REALISTIC MOCK DATA (Used while Django Backend & AI Engine are in dev)
// =========================================================================

// Machine Catalog
const MACHINE_CATALOG = {
  'CNC-500': {
    name: 'CNC Milling Machine 5-Axis (Model: CNC-500-HD)',
    shortName: 'CNC Milling (CNC-500)',
    manualName: 'CNC-500 5-Axis Milling Service Manual',
    revision: 'Rev 3.4 (2025)',
    defaultPage: 'Page 142 (Section 4.3.2)'
  },
  'HMP-250': {
    name: 'Hydraulic Injection Molding Press (Model: HMP-250-V)',
    shortName: 'Hydraulic Press (HMP-250)',
    manualName: 'HMP-250 Hydraulic Press Maintenance Guide',
    revision: 'Rev 2.1 (2024)',
    defaultPage: 'Page 88 (Section 5.2.0)'
  },
  'IRB-6700': {
    name: 'Industrial Robotic Arm 6-Axis (Model: IRB-6700-200)',
    shortName: 'Robotic Arm (IRB-6700)',
    manualName: 'IRB-6700 Industrial Robot Safety & Integration Manual',
    revision: 'Rev 4.0 (2025)',
    defaultPage: 'Page 22 (Section 1.4.1)'
  },
  'ACS-100': {
    name: 'Automated Conveyor Sorting System (Model: ACS-100-PRO)',
    shortName: 'Conveyor Sorter (ACS-100)',
    manualName: 'ACS-100 Conveyor Operational & Maintenance Handbook',
    revision: 'Rev 1.9 (2023)',
    defaultPage: 'Page 47 (Section 3.3.4)'
  }
};

// Structure-Aware Knowledge Base for Realistic Simulation
const MOCK_KNOWLEDGE_BASE = [
  {
    keywords: ['e-304', 'overheat', 'spindle', 'thermal', 'temperature'],
    machine: 'CNC-500',
    title: 'Spindle Overheat (Error E-304) Resolution Procedure',
    manualName: 'CNC-500 5-Axis Milling Service Manual',
    revision: 'Rev 3.4 (2025)',
    page: 'Page 142 (Section 4.3.2)',
    confidence: '98.4%',
    hierarchy: 'Chapter 4 > Spindle Subsystem > 4.3 Thermal Alarms > 4.3.2 Error E-304',
    answerHtml: `
      <p class="mb-2">According to the technical service manual, <strong>Error E-304</strong> indicates that spindle bearing thermistor <code>TH-02</code> has exceeded the operating ceiling of <strong>75.0 °C</strong>. Follow the certified steps below:</p>
      <ol class="ps-3 mb-3">
        <li class="mb-1"><strong>Engage Controlled Feed Hold:</strong> Immediately pause the active cycle via the control pendant. Do not cut main breaker power suddenly to prevent thermal shock to ceramic bearings.</li>
        <li class="mb-1"><strong>Check Coolant Circuit Flow:</strong> Verify chiller reservoir fluid level and ensure manifold supply valve <code>V-12</code> is in the fully open position.</li>
        <li class="mb-1"><strong>Inspect Return Filter Mesh:</strong> Clear cartridge filter <code>F-02</code> of swarf or metal fines that may impede cooling return pressure.</li>
        <li><strong>Mandatory Idle Dwell:</strong> Maintain auxiliary chiller circulation for a minimum of 20 minutes until temperature stabilizes below 50.0 °C before clearing the alarm.</li>
      </ol>
      <div class="alert alert-warning py-2 px-3 small mb-0 d-flex align-items-center gap-2">
        <i class="bi bi-exclamation-triangle-fill flex-shrink-0 text-warning fs-5"></i>
        <div>
          <strong>Safety Protocol:</strong> If the temperature does not drop below 60.0 °C within 10 minutes of coolant circulation, initiate Lockout/Tagout (LOTO) and contact the Shift Supervisor.
        </div>
      </div>
    `
  },
  {
    keywords: ['torque', 'filter', 'hydraulic', 'replacement'],
    machine: 'HMP-250',
    title: 'Hydraulic Return Filter Replacement & Torque Specifications',
    manualName: 'HMP-250 Hydraulic Press Maintenance Guide',
    revision: 'Rev 2.1 (2024)',
    page: 'Page 88 (Section 5.2.0)',
    confidence: '97.1%',
    hierarchy: 'Chapter 5 > Hydraulic Circuit Maintenance > 5.2 High-Pressure Return Filters',
    answerHtml: `
      <p class="mb-2">Filter element cartridge <code>HYD-FC-88</code> must be serviced under zero hydraulic residual pressure conditions:</p>
      <ol class="ps-3 mb-3">
        <li class="mb-1"><strong>Depressurize Hydraulic Accumulator:</strong> Actuate bleed valve <code>BV-01</code> to verify manometer reads 0.0 bar before loosening manifold.</li>
        <li class="mb-1"><strong>Extract & Inspect Cartridge:</strong> Remove old element; inspect bottom sump for brass particles indicative of pump wear.</li>
        <li class="mb-1"><strong>Install New Cartridge:</strong> Coat Viton O-ring with clean ISO VG 46 mineral oil.</li>
        <li><strong>Torque Housing:</strong> Tighten retaining cap using calibrated torque wrench to exactly <span class="badge bg-primary">45.0 Nm ± 2.0 Nm</span>.</li>
      </ol>
      <div class="alert alert-info py-2 px-3 small mb-0">
        <i class="bi bi-info-circle-fill me-1"></i> <strong>Note:</strong> Purge air via bleed nipple G-3 until bubble-free stream appears prior to full load clamping.
      </div>
    `
  },
  {
    keywords: ['loto', 'emergency', 'shutdown', 'lockout', 'tagout', 'safety'],
    machine: 'IRB-6700',
    title: 'Emergency Shutdown & Lockout/Tagout (LOTO) Protocol',
    manualName: 'IRB-6700 Industrial Robot Safety & Integration Manual',
    revision: 'Rev 4.0 (2025)',
    page: 'Page 22 (Section 1.4.1)',
    confidence: '99.5%',
    hierarchy: 'Chapter 1 > Plant Safety & Hazard Isolation > 1.4 Electrical & Pneumatic LOTO',
    answerHtml: `
      <p class="mb-2"><strong>Level 4 Hazardous Stored Energy System:</strong> Follow OSHA 1910.147 and ISO 10218-1 mandatory isolation procedure:</p>
      <ol class="ps-3 mb-3">
        <li class="mb-1">Depress emergency stop button <code>ES-01</code> on teach pendant or cell safety fence gate.</li>
        <li class="mb-1">Rotate Main Isolation Disconnect switch <code>Q1</code> on IRC5 controller to position <strong>OFF (0)</strong>.</li>
        <li class="mb-1">Apply personal safety padlock and danger tag to disconnect hasp.</li>
        <li>Discharge counterweight pneumatic assist reservoir by opening manual drain valve <code>PV-04</code>.</li>
      </ol>
      <div class="alert alert-danger py-2 px-3 small mb-0">
        <i class="bi bi-shield-fill-x me-1"></i> <strong>Critical:</strong> Verify zero energy state across all 3 phases (L1/L2/L3) with a CAT IV 600V certified multimeter before cell entry.
      </div>
    `
  },
  {
    keywords: ['calibration', 'homing', 'axis', 'sensor', 'zero'],
    machine: 'CNC-500',
    title: 'Axis Optical Proximity Sensor Calibration & Zero Offset',
    manualName: 'CNC-500 5-Axis Milling Service Manual',
    revision: 'Rev 3.4 (2025)',
    page: 'Page 95 (Section 3.5.1)',
    confidence: '95.6%',
    hierarchy: 'Chapter 3 > Axis Drives & Servos > 3.5 Homing Proximity Calibration',
    answerHtml: `
      <p class="mb-2">If axis homing repeatability exhibits deviation exceeding 0.005 mm, execute the calibration routine:</p>
      <ol class="ps-3 mb-3">
        <li class="mb-1">Clean optical sensor glass face using lint-free wipe dampened with 99% isopropyl alcohol.</li>
        <li class="mb-1">Check sensor detection air gap with non-magnetic feeler gauge (Nominal: <strong>1.50 mm ± 0.15 mm</strong>).</li>
        <li class="mb-1">Jog axis in manual 1% feed towards granite reference cube until tactile micrometer registers 0.000.</li>
        <li>In CNC controller MDI mode, execute parameter update <code>G92 X0.000 Y0.000 Z0.000</code>.</li>
      </ol>
    `
  }
];

// Query History Data with localStorage persistence across page routes
const STORAGE_KEY = 'mma_query_history';

const DEFAULT_QUERY_HISTORY = [
  {
    id: 1,
    timestamp: '12:15 PM',
    machine: 'CNC Milling (CNC-500)',
    question: 'How do I troubleshoot Spindle Overheat Error E-304?',
    manual: 'CNC-500 5-Axis Milling Service Manual',
    revision: 'Rev 3.4 (2025)',
    page: 'Page 142 (Section 4.3.2)'
  },
  {
    id: 2,
    timestamp: '11:42 AM',
    machine: 'Hydraulic Press (HMP-250)',
    question: 'What is the hydraulic filter replacement procedure and torque spec?',
    manual: 'HMP-250 Hydraulic Press Maintenance Guide',
    revision: 'Rev 2.1 (2024)',
    page: 'Page 88 (Section 5.2.0)'
  },
  {
    id: 3,
    timestamp: '10:05 AM',
    machine: 'Robotic Arm (IRB-6700)',
    question: 'Show Emergency Shutdown and Lockout/Tagout (LOTO) protocol.',
    manual: 'IRB-6700 Industrial Robot Safety & Integration Manual',
    revision: 'Rev 4.0 (2025)',
    page: 'Page 22 (Section 1.4.1)'
  }
];

function loadQueryHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('[Query History] Failed to parse localStorage history:', e);
  }
  return [...DEFAULT_QUERY_HISTORY];
}

function persistQueryHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queryHistory));
  } catch (e) {
    console.warn('[Query History] Failed to save history to localStorage:', e);
  }
}

let queryHistory = loadQueryHistory();

// =========================================================================
// INITIALIZATION ON DOM READY
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize UI Event Handlers
  setupFormHandlers();
  setupMachineSelection();
  setupPromptChips();
  setupSidebarNavigation();

  // 2. Render Initial History Table
  renderQueryHistoryTable();

  // 3. Sync initial machine metadata with KPI cards (if machineSelect present or default)
  const machineSelect = document.getElementById('machineSelect');
  const initialMachineKey = machineSelect ? machineSelect.value : 'CNC-500';
  updateMachineMetadataUI(initialMachineKey);

  // 4. Handle pre-filled query param if redirected from Query History page
  const urlParams = new URLSearchParams(window.location.search);
  const reaskQuery = urlParams.get('q');
  if (reaskQuery) {
    const qInput = document.getElementById('questionInput');
    if (qInput) {
      qInput.value = reaskQuery;
      qInput.focus();
    }
  }

  console.log('[Manufacturing Assistant] Field Engineer Dashboard initialized.');
  console.log('[Django Integration Status] USE_DJANGO_BACKEND =', DJANGO_API_CONFIG.USE_DJANGO_BACKEND);
});

// =========================================================================
// SIDEBAR NAVIGATION & SCROLL
// =========================================================================
function setupSidebarNavigation() {
  const navLinks = document.querySelectorAll('.sidebar .nav-link');
  
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');
    });
  });

  // Focus Question Box on "Ask AI" nav click
  const navAskAi = document.getElementById('navAskAi');
  if (navAskAi) {
    navAskAi.addEventListener('click', () => {
      setTimeout(() => {
        const input = document.getElementById('questionInput');
        if (input) input.focus();
      }, 300);
    });
  }
}

// =========================================================================
// MACHINE SELECTION HANDLER
// =========================================================================
function setupMachineSelection() {
  const machineSelect = document.getElementById('machineSelect');
  if (!machineSelect) return;

  machineSelect.addEventListener('change', (e) => {
    const selectedKey = e.target.value;
    updateMachineMetadataUI(selectedKey);
    showAppToast(`Context switched to: ${MACHINE_CATALOG[selectedKey]?.shortName || selectedKey}`);
  });
}

function updateMachineMetadataUI(machineKey) {
  const machine = MACHINE_CATALOG[machineKey];
  if (!machine) return;

  // Update Top KPI cards
  const kpiMachine = document.getElementById('kpiTargetMachine');
  const kpiManual = document.getElementById('kpiManualName');
  const sidebarMachine = document.getElementById('sidebarMachineName');

  if (kpiMachine) kpiMachine.textContent = machine.shortName;
  if (kpiManual) kpiManual.textContent = machine.manualName;
  if (sidebarMachine) sidebarMachine.textContent = machine.shortName;

  // Update initial source fields if not yet answered
  const sourceManual = document.getElementById('sourceManualName');
  const sourceRev = document.getElementById('sourceRevision');
  const sourcePg = document.getElementById('sourcePage');

  if (sourceManual) sourceManual.textContent = machine.manualName;
  if (sourceRev) sourceRev.textContent = machine.revision;
  if (sourcePg) sourcePg.textContent = machine.defaultPage;
}

// =========================================================================
// QUICK PROMPT CHIPS HANDLER
// =========================================================================
function setupPromptChips() {
  const chips = document.querySelectorAll('.prompt-chip');
  const questionInput = document.getElementById('questionInput');
  
  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      const query = chip.getAttribute('data-query');
      if (questionInput && query) {
        questionInput.value = query;
        questionInput.focus();
      }
    });
  });
}

// =========================================================================
// QUESTION FORM & "ASK AI" SUBMISSION
// =========================================================================
function setupFormHandlers() {
  const form = document.getElementById('aiQuestionForm');
  const resetBtn = document.getElementById('resetQuestionBtn');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const viewFullManualBtn = document.getElementById('viewFullManualBtn');

  // Reset button
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      const questionInput = document.getElementById('questionInput');
      if (questionInput) {
        questionInput.value = '';
        questionInput.focus();
      }
    });
  }

  // Clear history button
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', handleClearHistory);
  }

  // View full manual link
  if (viewFullManualBtn) {
    viewFullManualBtn.addEventListener('click', () => {
      const manualName = document.getElementById('sourceManualName').textContent.trim();
      showAppToast(`Opening document viewer for: ${manualName}`);
    });
  }

  // Submit Question
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const machineKey = document.getElementById('machineSelect').value;
      const questionText = document.getElementById('questionInput').value.trim();

      if (!questionText) {
        showAppToast('Please enter a machine question first.');
        document.getElementById('questionInput').focus();
        return;
      }

      // Execute AI Query
      submitAiQuestion(machineKey, questionText);
    });
  }
}

/**
 * Handles the AI question dispatch (routes between Django API and Mock Data)
 */
function submitAiQuestion(machineKey, question) {
  setLoadingState(true);

  // =====================================================================
  // DJANGO REST API INTEGRATION POINT
  // =====================================================================
  if (DJANGO_API_CONFIG.USE_DJANGO_BACKEND) {
    /**
     * Django REST API Endpoint: POST /api/ai/query/
     * 
     * Expected Request Payload:
     * {
     *   "machine_id": machineKey,
     *   "question": question,
     *   "structure_aware": true
     * }
     * 
     * Expected Response JSON Schema:
     * {
     *   "status": "success",
     *   "title": "Spindle Overheat Resolution",
     *   "answer_html": "<p>Steps to resolve...</p>",
     *   "confidence": "98.4%",
     *   "source": {
     *      "manual_name": "CNC-500 Service Manual",
     *      "revision": "Rev 3.4 (2025)",
     *      "page_number": "Page 142",
     *      "hierarchy": "Chapter 4 > Spindle Subsystem"
     *   }
     * }
     */
    const endpointUrl = `${DJANGO_API_CONFIG.BASE_URL}${DJANGO_API_CONFIG.ENDPOINTS.ASK_AI}`;

    fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // 'X-CSRFToken': getCookie('csrftoken') // Add when CSRF token is required
      },
      body: JSON.stringify({
        machine_id: machineKey,
        question: question,
        structure_aware: true
      })
    })
    .then(response => {
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      setLoadingState(false);
      renderAiResponse({
        title: data.title,
        answerHtml: data.answer_html,
        manualName: data.source.manual_name,
        revision: data.source.revision,
        page: data.source.page_number,
        hierarchy: data.source.hierarchy,
        confidence: data.confidence
      }, machineKey, question);
    })
    .catch(error => {
      console.error('[Django API Error]', error);
      setLoadingState(false);
      showAppToast(`Backend connection failed: ${error.message}. Falling back to offline knowledge base.`);
      // Graceful fallback to mock data
      processMockQuery(machineKey, question);
    });

  } else {
    // =====================================================================
    // OFFLINE MOCK SIMULATION (Active during development)
    // =====================================================================
    setTimeout(() => {
      setLoadingState(false);
      processMockQuery(machineKey, question);
    }, 600);
  }
}

/**
 * Searches the mock knowledge base and renders realistic response
 */
function processMockQuery(machineKey, question) {
  const qLower = question.toLowerCase();
  const machine = MACHINE_CATALOG[machineKey] || MACHINE_CATALOG['CNC-500'];

  // Check matching entry
  let match = MOCK_KNOWLEDGE_BASE.find(item => 
    item.keywords.some(kw => qLower.includes(kw))
  );

  // If no direct keyword match, construct dynamic structured fallback response
  if (!match) {
    match = {
      title: `General Diagnostic SOP for ${machine.shortName}`,
      manualName: machine.manualName,
      revision: machine.revision,
      page: machine.defaultPage,
      confidence: '91.8%',
      hierarchy: `${machine.manualName} > Chapter 2: Standard Operations > Diagnostics`,
      answerHtml: `
        <p class="mb-2">Retrieved general operational specification for query: <em>"${escapeHtml(question)}"</em>.</p>
        <div class="p-3 border rounded bg-light mb-2">
          <strong class="d-block mb-1 text-primary"><i class="bi bi-gear-wide me-1"></i>Standard Operating Procedure:</strong>
          <ul class="mb-0 ps-3">
            <li>Ensure active cycle is paused before checking mechanical assemblies.</li>
            <li>Consult internal telemetry register on the machine PLC main panel.</li>
            <li>Verify all sensor connectors and wiring harnesses are securely seated.</li>
          </ul>
        </div>
        <p class="small text-muted mb-0">For full schematic details, inspect the chapter references listed below.</p>
      `
    };
  }

  renderAiResponse(match, machineKey, question);
}

/**
 * Updates the AI Answer section and Source Information cards
 */
function renderAiResponse(data, machineKey, question) {
  const machine = MACHINE_CATALOG[machineKey] || MACHINE_CATALOG['CNC-500'];

  // 1. Update AI Answer Area
  document.getElementById('answerHeading').innerHTML = `
    <i class="bi bi-tools text-primary me-2"></i>${escapeHtml(data.title)}
  `;
  document.getElementById('answerBody').innerHTML = data.answerHtml;
  document.getElementById('answerConfidence').textContent = `Confidence: ${data.confidence || '98.0%'}`;
  
  const now = new Date();
  document.getElementById('answerTimestamp').innerHTML = `
    <i class="bi bi-clock-history me-1"></i>Last Updated: Today at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
  `;

  // 2. Update Source Information (Requirement 5)
  document.getElementById('sourceManualName').textContent = data.manualName;
  document.getElementById('sourceManualName').title = data.manualName;
  document.getElementById('sourceRevision').textContent = data.revision;
  document.getElementById('sourcePage').textContent = data.page;
  
  if (data.hierarchy) {
    document.getElementById('sourceHierarchy').textContent = `Path: ${data.hierarchy}`;
  }

  // 3. Add to Query History
  addQueryToHistory({
    machine: machine.shortName,
    question: question,
    manual: data.manualName,
    revision: data.revision,
    page: data.page
  });

  // 4. Smooth scroll into view
  const answerContainer = document.getElementById('aiAnswerContainer');
  if (answerContainer) {
    answerContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  showAppToast('AI Answer and verified source citations updated.');
}

/**
 * Manages button loading spinner states
 */
function setLoadingState(isLoading) {
  const btn = document.getElementById('askAiBtn');
  const spinner = document.getElementById('btnSpinner');
  const icon = document.getElementById('btnIcon');
  const text = document.getElementById('btnText');

  if (!btn) return;

  if (isLoading) {
    btn.disabled = true;
    if (spinner) spinner.classList.remove('d-none');
    if (icon) icon.classList.add('d-none');
    if (text) text.textContent = 'Searching Manuals...';
  } else {
    btn.disabled = false;
    if (spinner) spinner.classList.add('d-none');
    if (icon) icon.classList.remove('d-none');
    if (text) text.textContent = 'Ask AI';
  }
}

// =========================================================================
// QUERY HISTORY MANAGEMENT
// =========================================================================
function addQueryToHistory(entry) {
  const now = new Date();
  const newRecord = {
    id: Date.now(),
    timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    machine: entry.machine,
    question: entry.question,
    manual: entry.manual,
    revision: entry.revision,
    page: entry.page
  };

  queryHistory.unshift(newRecord);
  persistQueryHistory();
  renderQueryHistoryTable();

  // DJANGO REST API INTEGRATION POINT: POST /api/queries/history/
  // If Django backend is enabled, send record to server for persistence:
  if (DJANGO_API_CONFIG.USE_DJANGO_BACKEND) {
    fetch(`${DJANGO_API_CONFIG.BASE_URL}${DJANGO_API_CONFIG.ENDPOINTS.GET_HISTORY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRecord)
    }).catch(err => console.error('[Django History Log Error]', err));
  }
}

function renderQueryHistoryTable() {
  const tbody = document.getElementById('historyTableBody');
  const counterBadge = document.getElementById('historyCounterBadge');
  
  if (counterBadge) counterBadge.textContent = queryHistory.length;
  if (!tbody) return;

  if (queryHistory.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center py-4 text-muted">
          <i class="bi bi-clock-history d-block fs-3 mb-1 text-secondary opacity-50"></i>
          No queries recorded yet. Use the "Ask AI" form above to begin.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = queryHistory.map(item => `
    <tr>
      <td class="ps-4 text-white-50 font-monospace">${item.timestamp}</td>
      <td class="fw-semibold text-white">${escapeHtml(item.machine)}</td>
      <td>
        <span class="d-inline-block text-truncate text-white-50" style="max-width: 320px;" title="${escapeHtml(item.question)}">
          ${escapeHtml(item.question)}
        </span>
      </td>
      <td>
        <span class="badge bg-dark text-cyan border border-info border-opacity-25 font-monospace">
          <i class="bi bi-file-earmark-pdf me-1 text-info"></i>${escapeHtml(item.manual)} &bull; ${escapeHtml(item.page)}
        </span>
      </td>
      <td class="text-end pe-4">
        <button class="btn btn-sm btn-link text-info text-decoration-none py-0" onclick="reRunQuery('${escapeHtml(item.question)}')">
          Re-ask <i class="bi bi-arrow-clockwise"></i>
        </button>
      </td>
    </tr>
  `).join('');
}

function handleClearHistory() {
  queryHistory = [];
  persistQueryHistory();
  renderQueryHistoryTable();
  showAppToast('Query history cleared.');

  // DJANGO REST API INTEGRATION POINT: DELETE /api/queries/history/
  if (DJANGO_API_CONFIG.USE_DJANGO_BACKEND) {
    fetch(`${DJANGO_API_CONFIG.BASE_URL}${DJANGO_API_CONFIG.ENDPOINTS.CLEAR_HISTORY}`, {
      method: 'DELETE'
    }).catch(err => console.error('[Django History Clear Error]', err));
  }
}

// Global function to re-run query from history table
window.reRunQuery = function(questionText) {
  const questionInput = document.getElementById('questionInput');
  if (questionInput) {
    questionInput.value = questionText;
    questionInput.focus();
    const form = document.getElementById('aiQuestionForm');
    if (form) {
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  } else {
    window.location.href = `index.html?q=${encodeURIComponent(questionText)}#askAiSection`;
  }
};

// =========================================================================
// UTILITY FUNCTIONS
// =========================================================================
function showAppToast(message) {
  const toastEl = document.getElementById('appToast');
  const toastMsg = document.getElementById('toastMessage');
  if (toastEl && toastMsg) {
    toastMsg.textContent = message;
    const toast = new bootstrap.Toast(toastEl, { delay: 3500 });
    toast.show();
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str.toString().replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}
