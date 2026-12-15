/**
 * phase2-inspection.js
 * Phase 2 – Engineer Dashboard: Single Inspection, Batch Inspection, Inspection History.
 * Vanilla JS only. Requires inspection-api.js to be loaded first.
 */

'use strict';

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------
function esc(str) {
  if (str == null) return '';
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function formatDatetime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  } catch (_) { return iso; }
}

function badgeForClass(cls) {
  if (!cls) return '<span class="badge bg-secondary">Pending</span>';
  const norm = cls.toLowerCase();
  if (norm === 'normal') return '<span class="badge insp-badge-normal"><i class="bi bi-check-circle-fill me-1"></i>Normal</span>';
  if (norm === 'defective') return '<span class="badge insp-badge-defective"><i class="bi bi-exclamation-triangle-fill me-1"></i>Defective</span>';
  return `<span class="badge bg-secondary">${esc(cls)}</span>`;
}

function confidenceBar(val) {
  if (val == null) return '';
  const pct = Math.round(val * 100);
  const color = pct >= 85 ? 'var(--lux-gold)' : pct >= 60 ? '#ffc107' : '#dc3545';
  return `
    <div class="insp-confidence-wrap mt-1">
      <div class="insp-confidence-bar" style="width:${pct}%;background:${color};"></div>
    </div>
    <small class="text-white-50">${pct}% confidence</small>`;
}

function showToast(msg, type = 'info') {
  if (typeof showAppToast === 'function') {
    showAppToast(msg);
    return;
  }
  const toastEl = document.getElementById('appToast');
  const toastMsg = document.getElementById('toastMessage');
  if (toastEl && toastMsg) {
    toastMsg.textContent = msg;
    const toast = new bootstrap.Toast(toastEl, { delay: 3500 });
    toast.show();
  }
}

// ---------------------------------------------------------------------------
// Phase 2 KPI Cards (shown on engineer dashboard section)
// ---------------------------------------------------------------------------
const InspectionKPI = {
  async load() {
    try {
      const data = await INSPECTION_API.analytics.overview();
      const fields = {
        'kpiTotalInsp': data.total_inspections ?? 0,
        'kpiNormal': data.normal_count ?? 0,
        'kpiDefective': data.defective_count ?? 0,
        'kpiPendingReview': data.pending_reviews ?? 0,
      };
      for (const [id, val] of Object.entries(fields)) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      }
    } catch (e) {
      console.warn('[InspectionKPI] Could not load analytics:', e.message);
    }
  }
};

// ---------------------------------------------------------------------------
// Single Inspection Module
// ---------------------------------------------------------------------------
const SingleInspectionModule = (() => {
  const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
  let selectedFile = null;

  function init() {
    const dropzone = document.getElementById('singleDropzone');
    const fileInput = document.getElementById('singleFileInput');
    const productSel = document.getElementById('singleProductSelect');
    const submitBtn = document.getElementById('singleSubmitBtn');

    if (!dropzone || !fileInput) return;

    // Product list
    loadProducts(productSel);

    // Dropzone click
    dropzone.addEventListener('click', () => fileInput.click());

    // Drag-and-drop
    dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('dragover'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', e => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      const files = e.dataTransfer.files;
      if (files.length) handleFileSelected(files[0]);
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files.length) handleFileSelected(fileInput.files[0]);
    });

    if (submitBtn) submitBtn.addEventListener('click', handleSubmit);
  }

  async function loadProducts(sel) {
    if (!sel) return;
    try {
      const data = await INSPECTION_API.products.list(true);
      const items = Array.isArray(data) ? data : (data.results || []);
      sel.innerHTML = '<option value="">Select a product…</option>';
      items.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = `${esc(p.name)} (${esc(p.code)})`;
        sel.appendChild(opt);
      });
    } catch (e) {
      console.warn('[SingleInspection] Products load failed:', e.message);
    }
  }

  function handleFileSelected(file) {
    const errEl = document.getElementById('singleFileError');
    const previewWrap = document.getElementById('singlePreviewWrap');
    const previewImg = document.getElementById('singlePreviewImg');

    // Validate type
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      if (errEl) errEl.textContent = 'Only JPEG and PNG files are allowed.';
      selectedFile = null;
      return;
    }
    // Validate size
    if (file.size > MAX_SIZE) {
      if (errEl) errEl.textContent = 'File exceeds 5 MB limit.';
      selectedFile = null;
      return;
    }

    if (errEl) errEl.textContent = '';
    selectedFile = file;

    // Show preview
    const reader = new FileReader();
    reader.onload = e => {
      if (previewImg) previewImg.src = e.target.result;
      if (previewWrap) previewWrap.classList.remove('d-none');

      // Validate dimensions
      const img = new Image();
      img.onload = () => {
        if (img.width < 64 || img.height < 64 || img.width > 4096 || img.height > 4096) {
          if (errEl) errEl.textContent = `Image dimensions ${img.width}×${img.height} out of range (64–4096 px).`;
          selectedFile = null;
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit() {
    const productSel = document.getElementById('singleProductSelect');
    const submitBtn = document.getElementById('singleSubmitBtn');
    const resultEl = document.getElementById('singleResultPanel');
    const errEl = document.getElementById('singleFileError');

    if (!productSel || !productSel.value) {
      showToast('Please select a product first.');
      return;
    }
    if (!selectedFile) {
      if (errEl) errEl.textContent = 'Please select a valid image file.';
      return;
    }

    // Show spinner
    if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Analysing…'; }
    if (resultEl) { resultEl.innerHTML = '<div class="text-center text-white-50 py-4"><span class="spinner-border"></span><p class="mt-2 small">Running AI inspection…</p></div>'; resultEl.classList.remove('d-none'); }

    try {
      const fd = new FormData();
      fd.append('product', productSel.value);
      fd.append('image', selectedFile, selectedFile.name);

      const data = await INSPECTION_API.inspection.single(fd);
      renderSingleResult(resultEl, data);
      showToast('Inspection complete.');
      InspectionKPI.load(); // refresh KPIs
    } catch (e) {
      if (resultEl) resultEl.innerHTML = `<div class="alert alert-danger"><i class="bi bi-x-octagon-fill me-2"></i>Inspection failed: ${esc(e.message)}</div>`;
      showToast('Inspection failed: ' + e.message, 'error');
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="bi bi-play-circle-fill me-2"></i>Run Inspection'; }
    }
  }

  function renderSingleResult(container, data) {
    if (!container) return;
    const pred = data.prediction || {};
    const cls = data.predicted_class || pred.predicted_class || null;
    const conf = data.confidence ?? pred.confidence ?? null;
    const imgUrl = data.image_url || null;
    const status = data.status || 'completed';
    const reviewStatus = (data.reviews && data.reviews.length > 0) ? data.reviews[0].decision : 'pending';

    container.innerHTML = `
      <div class="insp-result-card">
        <div class="row g-3 align-items-start">
          ${imgUrl ? `<div class="col-md-4 text-center">
            <img src="${esc(imgUrl)}" class="insp-result-img img-fluid rounded" alt="Inspected image">
          </div>` : ''}
          <div class="${imgUrl ? 'col-md-8' : 'col-12'}">
            <div class="d-flex align-items-center gap-2 mb-2">
              <span class="text-white-50 small">AI Prediction:</span>
              ${badgeForClass(cls)}
            </div>
            ${confidenceBar(conf)}
            <hr class="border-white border-opacity-10 my-2">
            <div class="row g-2 small text-white-50 mt-1">
              <div class="col-6"><span class="text-white-75">Inspection ID</span><br>#${esc(data.id)}</div>
              <div class="col-6"><span class="text-white-75">Status</span><br>${esc(status)}</div>
              <div class="col-6"><span class="text-white-75">Model Version</span><br>${esc(pred.model_version || data.model_version || '—')}</div>
              <div class="col-6"><span class="text-white-75">Review Status</span><br><span class="badge bg-secondary text-capitalize">${esc(reviewStatus)}</span></div>
              <div class="col-12"><span class="text-white-75">Inspected At</span><br>${formatDatetime(data.uploaded_at || data.created_at)}</div>
            </div>
          </div>
        </div>
      </div>`;
    container.classList.remove('d-none');
  }

  return { init, loadProducts };
})();

// ---------------------------------------------------------------------------
// Batch Inspection Module
// ---------------------------------------------------------------------------
const BatchInspectionModule = (() => {
  const MAX_SIZE = 5 * 1024 * 1024;
  let fileList = [];
  let pollTimer = null;
  let currentBatchId = null;

  function init() {
    const fileInput = document.getElementById('batchFileInput');
    const addBtn = document.getElementById('batchAddFilesBtn');
    const submitBtn = document.getElementById('batchSubmitBtn');

    if (!fileInput) return;

    loadProducts(document.getElementById('batchProductSelect'));

    if (addBtn) addBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      Array.from(fileInput.files).forEach(f => addFile(f));
      fileInput.value = '';
      renderFileList();
    });
    if (submitBtn) submitBtn.addEventListener('click', handleSubmit);
  }

  async function loadProducts(sel) {
    if (!sel) return;
    try {
      const data = await INSPECTION_API.products.list(true);
      const items = Array.isArray(data) ? data : (data.results || []);
      sel.innerHTML = '<option value="">Select a product…</option>';
      items.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = `${esc(p.name)} (${esc(p.code)})`;
        sel.appendChild(opt);
      });
    } catch (e) {
      console.warn('[BatchInspection] Products load failed:', e.message);
    }
  }

  function addFile(file) {
    if (!['image/jpeg', 'image/png'].includes(file.type)) return;
    if (file.size > MAX_SIZE) { showToast(`Skipped "${file.name}": exceeds 5 MB.`); return; }
    // Avoid duplicates by name+size
    if (fileList.some(f => f.name === file.name && f.size === file.size)) return;
    fileList.push(file);
  }

  function removeFile(idx) {
    fileList.splice(idx, 1);
    renderFileList();
  }
  window._batchRemoveFile = removeFile;

  function renderFileList() {
    const wrap = document.getElementById('batchFileList');
    const countEl = document.getElementById('batchFileCount');
    if (!wrap) return;
    if (countEl) countEl.textContent = fileList.length;

    if (!fileList.length) {
      wrap.innerHTML = '<p class="text-white-50 small text-center py-2">No files selected.</p>';
      return;
    }

    wrap.innerHTML = fileList.map((f, i) => `
      <div class="batch-file-item d-flex align-items-center justify-content-between">
        <span class="small text-white text-truncate" style="max-width:220px;" title="${esc(f.name)}">
          <i class="bi bi-image text-info me-1"></i>${esc(f.name)}
        </span>
        <div class="d-flex align-items-center gap-2 ms-2 flex-shrink-0">
          <span class="text-white-50 small">${(f.size / 1024).toFixed(0)} KB</span>
          <button class="btn btn-sm btn-link text-danger p-0" onclick="_batchRemoveFile(${i})" title="Remove">
            <i class="bi bi-x-circle-fill"></i>
          </button>
        </div>
      </div>`).join('');
  }

  async function handleSubmit() {
    const productSel = document.getElementById('batchProductSelect');
    const submitBtn = document.getElementById('batchSubmitBtn');

    if (!productSel || !productSel.value) { showToast('Please select a product.'); return; }
    if (!fileList.length) { showToast('Please add at least one image.'); return; }

    const fd = new FormData();
    fd.append('registered_product', productSel.value);
    fileList.forEach(f => fd.append('images', f, f.name));

    if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Submitting…'; }

    try {
      const data = await INSPECTION_API.batch.create(fd);
      currentBatchId = data.id;
      fileList = [];
      renderFileList();
      showToast(`Batch #${data.id} submitted. Processing…`);
      renderBatchProgress(data);
      startPolling(data.id);
    } catch (e) {
      showToast('Batch submission failed: ' + e.message, 'error');
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="bi bi-upload me-2"></i>Submit Batch'; }
    }
  }

  function startPolling(batchId) {
    stopPolling();
    pollTimer = setInterval(async () => {
      try {
        const data = await INSPECTION_API.batch.getById(batchId);
        renderBatchProgress(data);
        if (['completed', 'failed', 'partial'].includes(data.status)) {
          stopPolling();
          showToast(`Batch #${batchId} ${data.status}.`);
          InspectionKPI.load();
        }
      } catch (e) {
        console.warn('[BatchPoll] Error:', e.message);
      }
    }, 4000);
  }

  function stopPolling() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  function renderBatchProgress(data) {
    const panel = document.getElementById('batchProgressPanel');
    if (!panel) return;

    const pct = data.progress_pct ?? (data.total_images ? Math.round((data.completed_images / data.total_images) * 100) : 0);
    const terminal = ['completed', 'failed', 'partial'].includes(data.status);
    const barColor = data.status === 'failed' ? '#dc3545' : data.status === 'partial' ? '#ffc107' : 'var(--lux-gold)';

    panel.classList.remove('d-none');
    panel.innerHTML = `
      <div class="insp-batch-progress p-3 rounded-3">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="fw-semibold text-white">Batch #${esc(String(data.id))}</span>
          <span class="badge ${terminal ? (data.status === 'completed' ? 'bg-success' : 'bg-warning text-dark') : 'bg-info text-dark'} text-capitalize">${esc(data.status)}</span>
        </div>
        <div class="insp-progress-track mb-2">
          <div class="insp-progress-fill" style="width:${pct}%;background:${barColor};"></div>
        </div>
        <div class="d-flex gap-4 small text-white-50">
          <span><i class="bi bi-images me-1"></i>Total: <strong class="text-white">${data.total_images}</strong></span>
          <span><i class="bi bi-check-circle me-1 text-success"></i>Done: <strong class="text-white">${data.completed_images}</strong></span>
          <span><i class="bi bi-x-circle me-1 text-danger"></i>Failed: <strong class="text-white">${data.failed_images}</strong></span>
          <span class="ms-auto">${pct}%</span>
        </div>
      </div>
      ${data.images && data.images.length ? renderBatchImageGrid(data.images) : ''}`;
  }

  function renderBatchImageGrid(images) {
    return `
      <div class="batch-image-grid mt-3">
        ${images.map(img => `
          <div class="batch-thumb-card">
            <div class="d-flex align-items-center justify-content-between mb-1">
              <span class="small text-truncate text-white-50" style="max-width:120px;" title="${esc(img.original_filename)}">${esc(img.original_filename)}</span>
              ${badgeForClass(img.predicted_class)}
            </div>
            ${img.confidence != null ? confidenceBar(img.confidence) : ''}
            ${img.error_message ? `<small class="text-danger">${esc(img.error_message)}</small>` : ''}
          </div>`).join('')}
      </div>`;
  }

  return { init };
})();

// ---------------------------------------------------------------------------
// Inspection History Module
// ---------------------------------------------------------------------------
const InspectionHistoryModule = (() => {
  let currentPage = 1;
  let totalPages = 1;

  function init() {
    const filterBtn = document.getElementById('histFilterBtn');
    const prevBtn = document.getElementById('histPrevBtn');
    const nextBtn = document.getElementById('histNextBtn');

    if (filterBtn) filterBtn.addEventListener('click', () => { currentPage = 1; load(); });
    if (prevBtn) prevBtn.addEventListener('click', () => { if (currentPage > 1) { currentPage--; load(); } });
    if (nextBtn) nextBtn.addEventListener('click', () => { if (currentPage < totalPages) { currentPage++; load(); } });

    load();
  }

  async function load() {
    const tbody = document.getElementById('histTableBody');
    const paginationEl = document.getElementById('histPagination');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-white-50 py-4"><span class="spinner-border spinner-border-sm me-2"></span>Loading…</td></tr>';

    const params = { page: currentPage };
    const classFilter = document.getElementById('histClassFilter');
    const fromFilter = document.getElementById('histFromDate');
    const toFilter = document.getElementById('histToDate');

    if (classFilter && classFilter.value) params.predicted_class = classFilter.value;
    if (fromFilter && fromFilter.value) params.date_from = fromFilter.value;
    if (toFilter && toFilter.value) params.date_to = toFilter.value;

    try {
      const data = await INSPECTION_API.inspection.history(params);
      const items = Array.isArray(data) ? data : (data.results || []);
      const count = data.count || items.length;
      const pageSize = data.page_size || 20;
      totalPages = Math.max(1, Math.ceil(count / pageSize));

      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-white-50 py-4">No inspections found.</td></tr>';
      } else {
        tbody.innerHTML = items.map(item => `
          <tr>
            <td class="text-white-50 font-monospace">#${esc(String(item.id))}</td>
            <td class="text-white">${esc(item.original_filename || '—')}</td>
            <td>${item.product_detail ? esc(item.product_detail.name) : '—'}</td>
            <td>${badgeForClass(item.predicted_class)}</td>
            <td>${item.confidence != null ? Math.round(item.confidence * 100) + '%' : '—'}</td>
            <td class="text-white-50 small">${formatDatetime(item.uploaded_at)}</td>
            <td>
              <button class="btn btn-sm btn-outline-info py-0 px-2" onclick="_histShowDetail(${item.id})">
                <i class="bi bi-eye-fill"></i>
              </button>
            </td>
          </tr>`).join('');
      }

      if (paginationEl) {
        paginationEl.innerHTML = `<span class="text-white-50 small">Page ${currentPage} of ${totalPages}</span>`;
        const prevBtn = document.getElementById('histPrevBtn');
        const nextBtn = document.getElementById('histNextBtn');
        if (prevBtn) prevBtn.disabled = currentPage <= 1;
        if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
      }
    } catch (e) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger py-4">${esc(e.message)}</td></tr>`;
    }
  }

  async function showDetail(id) {
    const modalBody = document.getElementById('histDetailModalBody');
    const modalEl = document.getElementById('histDetailModal');
    if (!modalEl) return;

    if (modalBody) modalBody.innerHTML = '<div class="text-center py-4"><span class="spinner-border"></span></div>';
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();

    try {
      const data = await INSPECTION_API.inspection.getById(id);
      const pred = data.prediction || {};
      const reviews = data.reviews || [];
      const reviewHtml = reviews.length ? reviews.map(r => `
        <div class="border border-white border-opacity-10 rounded-2 p-2 mb-2">
          <div class="d-flex justify-content-between align-items-center">
            <span class="badge ${r.decision === 'approved' ? 'bg-success' : r.decision === 'rejected' ? 'bg-danger' : 'bg-warning text-dark'} text-capitalize">${esc(r.decision)}</span>
            <small class="text-white-50">${formatDatetime(r.reviewed_at)}</small>
          </div>
          ${r.comments ? `<p class="small text-white-50 mt-1 mb-0">${esc(r.comments)}</p>` : ''}
          <small class="text-white-50">By: ${r.supervisor_detail ? esc(r.supervisor_detail.full_name) : '—'}</small>
        </div>`).join('') : '<p class="text-white-50 small">No supervisor reviews yet.</p>';

      if (modalBody) modalBody.innerHTML = `
        <div class="row g-3">
          ${data.image_url ? `<div class="col-md-5 text-center">
            <img src="${esc(data.image_url)}" class="img-fluid rounded insp-result-img" alt="Inspection image">
          </div>` : ''}
          <div class="${data.image_url ? 'col-md-7' : 'col-12'}">
            <table class="table table-sm table-dark table-borderless small mb-0">
              <tr><th class="text-white-50 fw-normal">File</th><td class="text-white">${esc(data.original_filename)}</td></tr>
              <tr><th class="text-white-50 fw-normal">Product</th><td>${data.product_detail ? esc(data.product_detail.name) : '—'}</td></tr>
              <tr><th class="text-white-50 fw-normal">Status</th><td>${esc(data.status)}</td></tr>
              <tr><th class="text-white-50 fw-normal">AI Prediction</th><td>${badgeForClass(data.predicted_class)}</td></tr>
              <tr><th class="text-white-50 fw-normal">Confidence</th><td>${data.confidence != null ? Math.round(data.confidence * 100) + '%' : '—'}</td></tr>
              <tr><th class="text-white-50 fw-normal">Model Version</th><td>${esc(pred.model_version || data.model_version || '—')}</td></tr>
              <tr><th class="text-white-50 fw-normal">Inspected At</th><td>${formatDatetime(data.uploaded_at)}</td></tr>
            </table>
          </div>
        </div>
        <hr class="border-white border-opacity-10 my-3">
        <h6 class="text-white fw-semibold mb-2"><i class="bi bi-clipboard2-check me-2 text-info"></i>Supervisor Reviews</h6>
        ${reviewHtml}`;
    } catch (e) {
      if (modalBody) modalBody.innerHTML = `<div class="alert alert-danger">${esc(e.message)}</div>`;
    }
  }

  window._histShowDetail = showDetail;

  return { init, load };
})();

// ---------------------------------------------------------------------------
// Engineer sidebar nav wiring – Phase 2 sections
// ---------------------------------------------------------------------------
function wirePhase2EngineerNav() {
  const sections = ['dashboardSection', 'askAiSection', 'historySection', 'inspectionSection', 'batchSection'];

  function showSection(id) {
    sections.forEach(sid => {
      const el = document.getElementById(sid);
      if (el) el.style.display = (sid === id) ? '' : 'none';
    });
  }

  const navMap = {
    'navInspection': 'inspectionSection',
    'navBatch': 'batchSection',
    'navInspHistory': 'historySection',
    'navDashboard': 'dashboardSection',
    'navAskAi': 'askAiSection',
    'navInspectionMobile': 'inspectionSection',
    'navBatchMobile': 'batchSection',
    'navInspHistoryMobile': 'historySection',
    'navDashboardMobile': 'dashboardSection',
    'navAskAiMobile': 'askAiSection',
  };

  for (const [navId, secId] of Object.entries(navMap)) {
    const link = document.getElementById(navId);
    if (!link) continue;
    link.addEventListener('click', e => {
      e.preventDefault();
      showSection(secId);
      // Update active class
      document.querySelectorAll('.sidebar .nav-link').forEach(l => l.classList.remove('active'));
      link.classList.add('active');
    });
  }
}

// ---------------------------------------------------------------------------
// DOMContentLoaded – init all modules
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  InspectionKPI.load();
  SingleInspectionModule.init();
  BatchInspectionModule.init();
  InspectionHistoryModule.init();
  wirePhase2EngineerNav();

  // Show Inspection workspace by default on page load
  const hash = location.hash ? location.hash.replace('#', '') : '';
  const initialSection = (hash && document.getElementById(hash)) ? hash : 'inspectionSection';
  const allSections = ['dashboardSection', 'askAiSection', 'historySection', 'inspectionSection', 'batchSection'];
  allSections.forEach(sid => {
    const el = document.getElementById(sid);
    if (el) el.style.display = (sid === initialSection) ? '' : 'none';
  });

  // Ensure corresponding nav link is active
  const targetLink = document.querySelector(.sidebar .nav-link[href='#']) || document.getElementById('navInspection');
  if (targetLink) {
    document.querySelectorAll('.sidebar .nav-link').forEach(l => l.classList.remove('active'));
    targetLink.classList.add('active');
  }
});

