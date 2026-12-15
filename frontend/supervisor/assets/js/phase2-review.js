/**
 * phase2-review.js
 * Phase 2 – Supervisor Dashboard: AI Inspection Review Queue, Review Submission, Review History.
 * Vanilla JS only. Uses the same auth pattern as supervisor script.js.
 */

'use strict';

// ---------------------------------------------------------------------------
// API helper (mirrors engineer pattern but uses supervisor token)
// ---------------------------------------------------------------------------
const REVIEW_API = (() => {
  const BASE_URL = 'http://localhost:8000/api';

  function getAuthHeaders() {
    try {
      const raw = sessionStorage.getItem('mma_auth_session');
      if (raw) {
        const session = JSON.parse(raw);
        if (session && session.token) {
          return { 'Authorization': `Token ${session.token}`, 'X-Requested-With': 'XMLHttpRequest' };
        }
      }
    } catch (e) { /* ignore */ }
    return { 'Authorization': 'Token 6e2571b57bb57498164fe20b62d7804d7a4f35cf', 'X-Requested-With': 'XMLHttpRequest' };
  }

  async function req(method, path, opts = {}) {
    const headers = { ...getAuthHeaders(), ...(opts.headers || {}) };
    const cfg = { method, headers };
    if (opts.body) cfg.body = opts.body;
    const resp = await fetch(`${BASE_URL}${path}`, cfg);
    if (!resp.ok) {
      let msg = `HTTP ${resp.status}`;
      try { const d = await resp.json(); msg = d.detail || d.error || JSON.stringify(d); } catch (_) {}
      throw new Error(msg);
    }
    const ct = resp.headers.get('content-type') || '';
    return ct.includes('application/json') ? resp.json() : resp.text();
  }

  return {
    inspections: {
      pending(params = {}) {
        const qs = new URLSearchParams(params).toString();
        return req('GET', `/supervisor/inspections/${qs ? '?' + qs : ''}`);
      },
      getById(id) { return req('GET', `/supervisor/inspections/${id}/`); }
    },
    reviews: {
      submit(inspectionId, payload) {
        return req('POST', `/supervisor/inspections/${inspectionId}/review/`, {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      },
      history(params = {}) {
        const qs = new URLSearchParams(params).toString();
        return req('GET', `/supervisor/reviews/${qs ? '?' + qs : ''}`);
      }
    },
    analytics: {
      overview() { return req('GET', '/analytics/overview/'); }
    }
  };
})();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function svEsc(str) {
  if (str == null) return '';
  return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function svFmtDate(iso) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }); }
  catch (_) { return iso; }
}

function svBadgeAI(cls) {
  if (!cls) return '<span class="badge bg-secondary">Pending</span>';
  const n = cls.toLowerCase();
  if (n === 'normal') return '<span class="badge" style="background:rgba(25,135,84,.2);color:#2eca6a;border:1px solid rgba(25,135,84,.5);"><i class="bi bi-check-circle-fill me-1"></i>Normal</span>';
  if (n === 'defective') return '<span class="badge" style="background:rgba(220,53,69,.2);color:#f56b6b;border:1px solid rgba(220,53,69,.5);"><i class="bi bi-exclamation-triangle-fill me-1"></i>Defective</span>';
  return `<span class="badge bg-secondary">${svEsc(cls)}</span>`;
}

function svBadgeDecision(d) {
  if (!d) return '<span class="badge bg-secondary">—</span>';
  const map = {
    approved: 'bg-success',
    rejected: 'bg-danger',
    needs_further_inspection: 'bg-warning text-dark'
  };
  const label = d.replace(/_/g, ' ');
  return `<span class="badge ${map[d] || 'bg-secondary'} text-capitalize">${svEsc(label)}</span>`;
}

function showSvToast(msg) {
  const el = document.getElementById('supervisorToast') || document.getElementById('appToast');
  const msgEl = document.getElementById('supervisorToastMsg') || document.getElementById('toastMessage');
  if (el && msgEl) {
    msgEl.textContent = msg;
    const t = new bootstrap.Toast(el, { delay: 3500 });
    t.show();
  }
}

// ---------------------------------------------------------------------------
// Review KPI Cards
// ---------------------------------------------------------------------------
const ReviewKPI = {
  async load() {
    try {
      const data = await REVIEW_API.analytics.overview();
      const map = {
        'svKpiPending': data.pending_reviews ?? 0,
        'svKpiApproved': '—',  // analytics doesn't break it down; use review count if available
        'svKpiRejected': '—',
        'svKpiNeeds': '—',
      };
      // Update pending badge in tab header
      const badge = document.getElementById('pendingReviewBadge');
      if (badge) badge.textContent = data.pending_reviews ?? 0;
      for (const [id, val] of Object.entries(map)) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      }
    } catch (e) {
      console.warn('[ReviewKPI]', e.message);
    }
  }
};

// ---------------------------------------------------------------------------
// Review Queue Module
// ---------------------------------------------------------------------------
const ReviewQueueModule = (() => {
  let currentPage = 1;
  let totalPages = 1;

  function init() {
    const filterBtn = document.getElementById('rvFilterBtn');
    const refreshBtn = document.getElementById('rvRefreshBtn');
    const prevBtn = document.getElementById('rvPrevBtn');
    const nextBtn = document.getElementById('rvNextBtn');

    if (filterBtn) filterBtn.addEventListener('click', () => { currentPage = 1; load(); });
    if (refreshBtn) refreshBtn.addEventListener('click', () => { currentPage = 1; load(); ReviewKPI.load(); });
    if (prevBtn) prevBtn.addEventListener('click', () => { if (currentPage > 1) { currentPage--; load(); } });
    if (nextBtn) nextBtn.addEventListener('click', () => { if (currentPage < totalPages) { currentPage++; load(); } });
  }

  async function load() {
    const tbody = document.getElementById('rvQueueTableBody');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="8" class="text-center text-white-50 py-4"><span class="spinner-border spinner-border-sm me-2"></span>Loading…</td></tr>';

    const params = { page: currentPage, status: 'completed' };
    const from = document.getElementById('rvFromDate');
    const to = document.getElementById('rvToDate');
    if (from && from.value) params.date_from = from.value;
    if (to && to.value) params.date_to = to.value;

    try {
      const data = await REVIEW_API.inspections.pending(params);
      const items = Array.isArray(data) ? data : (data.results || []);
      const count = data.count || items.length;
      const pageSize = data.page_size || 20;
      totalPages = Math.max(1, Math.ceil(count / pageSize));

      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center text-white-50 py-4"><i class="bi bi-check2-all me-2 text-success"></i>No pending reviews.</td></tr>';
      } else {
        tbody.innerHTML = items.map(item => `
          <tr>
            <td class="px-3 font-monospace text-white-50">#${svEsc(String(item.id))}</td>
            <td class="text-white text-truncate" style="max-width:140px;" title="${svEsc(item.original_filename)}">${svEsc(item.original_filename || '—')}</td>
            <td>${item.product_detail ? svEsc(item.product_detail.name) : '—'}</td>
            <td>${svBadgeAI(item.predicted_class)}</td>
            <td>${item.confidence != null ? Math.round(item.confidence * 100) + '%' : '—'}</td>
            <td class="text-white-50">${item.uploaded_by_detail ? svEsc(item.uploaded_by_detail.full_name) : '—'}</td>
            <td class="text-white-50">${svFmtDate(item.uploaded_at)}</td>
            <td>
              <button class="btn btn-sm btn-primary-glass py-0 px-2" onclick="_rvOpenReview(${item.id})">
                <i class="bi bi-pencil-fill me-1"></i>Review
              </button>
            </td>
          </tr>`).join('');
      }

      const pagEl = document.getElementById('rvPagination');
      if (pagEl) pagEl.textContent = `Page ${currentPage} of ${totalPages}`;
      const prevBtn = document.getElementById('rvPrevBtn');
      const nextBtn = document.getElementById('rvNextBtn');
      if (prevBtn) prevBtn.disabled = currentPage <= 1;
      if (nextBtn) nextBtn.disabled = currentPage >= totalPages;

    } catch (e) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center text-danger py-4">${svEsc(e.message)}</td></tr>`;
    }
  }

  return { init, load };
})();

// ---------------------------------------------------------------------------
// Review Detail & Submission Module
// ---------------------------------------------------------------------------
const ReviewDetailModule = (() => {
  let currentInspectionId = null;
  let alreadyReviewed = false;

  async function open(id) {
    currentInspectionId = id;
    alreadyReviewed = false;

    const modalBody = document.getElementById('rvDetailModalBody');
    const submitBtn = document.getElementById('rvSubmitBtn');
    const modalEl = document.getElementById('rvDetailModal');
    if (!modalEl) return;

    if (modalBody) modalBody.innerHTML = '<div class="text-center py-4"><span class="spinner-border"></span></div>';
    if (submitBtn) submitBtn.disabled = true;

    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();

    try {
      const data = await REVIEW_API.inspections.getById(id);
      const reviews = data.reviews || [];
      alreadyReviewed = reviews.length > 0;
      render(modalBody, data, reviews);
      if (submitBtn) submitBtn.disabled = alreadyReviewed;
      if (submitBtn) submitBtn.onclick = () => submitReview(id);
    } catch (e) {
      if (modalBody) modalBody.innerHTML = `<div class="alert alert-danger">${svEsc(e.message)}</div>`;
    }
  }

  function render(container, data, reviews) {
    if (!container) return;
    const pred = data.prediction || {};
    const conf = data.confidence != null ? Math.round(data.confidence * 100) : null;
    const imgUrl = data.image_url;

    const existingReviewHtml = reviews.length
      ? `<div class="alert alert-warning py-2 small mt-2">
          <i class="bi bi-exclamation-triangle-fill me-2"></i>
          This inspection has already been reviewed: ${svBadgeDecision(reviews[0].decision)}
          ${reviews[0].comments ? `<br><span class="text-muted">"${svEsc(reviews[0].comments)}"</span>` : ''}
        </div>` : '';

    container.innerHTML = `
      <div class="row g-3 mb-3">
        ${imgUrl ? `<div class="col-md-4 text-center">
          <img src="${svEsc(imgUrl)}" class="img-fluid rounded" style="max-height:200px;object-fit:contain;border:1px solid rgba(255,255,255,.1);" alt="Product image">
        </div>` : ''}
        <div class="${imgUrl ? 'col-md-8' : 'col-12'}">
          <table class="table table-sm table-dark table-borderless small mb-0">
            <tr><th class="text-white-50 fw-normal" style="width:36%">File</th><td class="text-white">${svEsc(data.original_filename)}</td></tr>
            <tr><th class="text-white-50 fw-normal">Product</th><td>${data.product_detail ? svEsc(data.product_detail.name) : '—'}</td></tr>
            <tr><th class="text-white-50 fw-normal">Status</th><td>${svEsc(data.status)}</td></tr>
            <tr><th class="text-white-50 fw-normal">AI Prediction</th><td>${svBadgeAI(data.predicted_class)}</td></tr>
            <tr><th class="text-white-50 fw-normal">Confidence</th><td>${conf != null ? conf + '%' : '—'}</td></tr>
            <tr><th class="text-white-50 fw-normal">Model Version</th><td>${svEsc(pred.model_version || data.model_version || '—')}</td></tr>
            <tr><th class="text-white-50 fw-normal">Submitted By</th><td>${data.uploaded_by_detail ? svEsc(data.uploaded_by_detail.full_name) : '—'}</td></tr>
            <tr><th class="text-white-50 fw-normal">Inspected At</th><td>${svFmtDate(data.uploaded_at)}</td></tr>
          </table>
        </div>
      </div>

      ${existingReviewHtml}

      ${!reviews.length ? `
      <hr class="border-white border-opacity-10 my-3">
      <h6 class="text-white fw-semibold mb-3"><i class="bi bi-clipboard2-check-fill me-2 text-info"></i>Supervisor Decision</h6>
      <div class="mb-3">
        <div class="d-flex flex-wrap gap-2">
          <div class="form-check">
            <input class="form-check-input" type="radio" name="rvDecision" id="rdApproved" value="approved">
            <label class="form-check-label text-success fw-semibold" for="rdApproved">
              <i class="bi bi-check-circle-fill me-1"></i>Approve
            </label>
          </div>
          <div class="form-check ms-3">
            <input class="form-check-input" type="radio" name="rvDecision" id="rdRejected" value="rejected">
            <label class="form-check-label text-danger fw-semibold" for="rdRejected">
              <i class="bi bi-x-circle-fill me-1"></i>Reject
            </label>
          </div>
          <div class="form-check ms-3">
            <input class="form-check-input" type="radio" name="rvDecision" id="rdNeeds" value="needs_further_inspection">
            <label class="form-check-label text-warning fw-semibold" for="rdNeeds">
              <i class="bi bi-arrow-repeat me-1"></i>Needs Further Inspection
            </label>
          </div>
        </div>
      </div>
      <div class="mb-2">
        <label class="form-label text-white-50 small fw-semibold">Comments <span class="text-muted">(optional)</span></label>
        <textarea class="form-control bg-dark text-white border-secondary" id="rvComments" rows="3"
          placeholder="Add remarks, observations or corrective action notes…"></textarea>
      </div>
      <div id="rvSubmitError" class="text-danger small mt-1"></div>
      ` : ''}`;
  }

  async function submitReview(id) {
    const submitBtn = document.getElementById('rvSubmitBtn');
    const errEl = document.getElementById('rvSubmitError');

    const selected = document.querySelector('input[name="rvDecision"]:checked');
    if (!selected) {
      if (errEl) errEl.textContent = 'Please select a decision.';
      return;
    }
    const comments = (document.getElementById('rvComments') || {}).value || '';

    if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Submitting…'; }

    try {
      await REVIEW_API.reviews.submit(id, { decision: selected.value, comments });
      showSvToast('Review submitted successfully.');
      const modal = bootstrap.Modal.getInstance(document.getElementById('rvDetailModal'));
      if (modal) modal.hide();
      ReviewQueueModule.load();
      ReviewHistoryModule.load();
      ReviewKPI.load();
    } catch (e) {
      if (errEl) errEl.textContent = 'Error: ' + e.message;
      showSvToast('Review submission failed: ' + e.message);
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="bi bi-send-fill me-2"></i>Submit Review'; }
    }
  }

  return { open };
})();

window._rvOpenReview = ReviewDetailModule.open.bind(ReviewDetailModule);

// ---------------------------------------------------------------------------
// Review History Module
// ---------------------------------------------------------------------------
const ReviewHistoryModule = (() => {
  let currentPage = 1;
  let totalPages = 1;

  function init() {
    const filterBtn = document.getElementById('rhFilterBtn');
    const prevBtn = document.getElementById('rhPrevBtn');
    const nextBtn = document.getElementById('rhNextBtn');
    if (filterBtn) filterBtn.addEventListener('click', () => { currentPage = 1; load(); });
    if (prevBtn) prevBtn.addEventListener('click', () => { if (currentPage > 1) { currentPage--; load(); } });
    if (nextBtn) nextBtn.addEventListener('click', () => { if (currentPage < totalPages) { currentPage++; load(); } });
  }

  async function load() {
    const tbody = document.getElementById('rhTableBody');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-white-50 py-4"><span class="spinner-border spinner-border-sm me-2"></span>Loading…</td></tr>';

    const params = { page: currentPage };
    const dec = document.getElementById('rhDecisionFilter');
    const from = document.getElementById('rhFromDate');
    const to = document.getElementById('rhToDate');
    if (dec && dec.value) params.decision = dec.value;
    if (from && from.value) params.date_from = from.value;
    if (to && to.value) params.date_to = to.value;

    try {
      const data = await REVIEW_API.reviews.history(params);
      const items = Array.isArray(data) ? data : (data.results || []);
      const count = data.count || items.length;
      const pageSize = data.page_size || 20;
      totalPages = Math.max(1, Math.ceil(count / pageSize));

      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-white-50 py-4">No reviews yet.</td></tr>';
      } else {
        tbody.innerHTML = items.map(rv => {
          const insp = rv.inspection_detail || {};
          return `
            <tr>
              <td class="px-3 font-monospace text-white-50">#${svEsc(String(rv.id))}</td>
              <td class="font-monospace text-white-50">#${svEsc(String(rv.inspection || '—'))}</td>
              <td class="text-white text-truncate" style="max-width:130px;">${svEsc(insp.original_filename || '—')}</td>
              <td>${svBadgeAI(insp.predicted_class)}</td>
              <td>${svBadgeDecision(rv.decision)}</td>
              <td class="text-white-50 text-truncate" style="max-width:160px;" title="${svEsc(rv.comments)}">${svEsc(rv.comments || '—')}</td>
              <td class="text-white-50">${svFmtDate(rv.reviewed_at)}</td>
            </tr>`;
        }).join('');
      }

      const pagEl = document.getElementById('rhPagination');
      if (pagEl) pagEl.textContent = `Page ${currentPage} of ${totalPages}`;
      const prevBtn = document.getElementById('rhPrevBtn');
      const nextBtn = document.getElementById('rhNextBtn');
      if (prevBtn) prevBtn.disabled = currentPage <= 1;
      if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    } catch (e) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger py-4">${svEsc(e.message)}</td></tr>`;
    }
  }

  return { init, load };
})();

// ---------------------------------------------------------------------------
// Tab event wiring
// ---------------------------------------------------------------------------
function wirePhase2SupervisorTabs() {
  const rvTab = document.getElementById('inspection-review-tab');
  const rhTab = document.getElementById('review-history-tab');

  if (rvTab) {
    rvTab.addEventListener('shown.bs.tab', () => {
      ReviewQueueModule.load();
      ReviewKPI.load();
    });
  }
  if (rhTab) {
    rhTab.addEventListener('shown.bs.tab', () => {
      ReviewHistoryModule.load();
    });
  }
}

// ---------------------------------------------------------------------------
// DOMContentLoaded
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  ReviewQueueModule.init();
  ReviewHistoryModule.init();
  wirePhase2SupervisorTabs();
  ReviewKPI.load(); // update pending badge immediately
  ReviewQueueModule.load(); // load review queue immediately
});

