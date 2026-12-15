/**
 * inspections.js
 * Phase 2 – Inspection & Batch Monitoring Module
 * Admin Dashboard: Read-only monitoring of AI inspection results
 */

'use strict';

/* ─────────────────────────────────────────────
   Inspections Module
   ───────────────────────────────────────────── */
const InspectionsModule = {
    data: [],
    currentPage: 1,
    totalCount: 0,
    pageSize: 20,
    filters: { predicted_class: '', status: '', product: '', date_from: '', date_to: '' },

    init() {
        this.bindFilters();
        this.load();
    },

    async load(page = 1) {
        this.currentPage = page;
        const tbody = document.getElementById('inspections-table-body');
        if (tbody) tbody.innerHTML = '<tr><td colspan="9" class="text-center py-4 text-muted"><span class="spinner-border spinner-border-sm me-2"></span>Loading inspections…</td></tr>';

        const params = { page };
        if (this.filters.predicted_class) params.predicted_class = this.filters.predicted_class;
        if (this.filters.status)          params.status          = this.filters.status;
        if (this.filters.product)         params.product         = this.filters.product;
        if (this.filters.date_from)       params.date_from       = this.filters.date_from;
        if (this.filters.date_to)         params.date_to         = this.filters.date_to;

        const res = await MMA_API.inspections.history(params);
        if (!res.ok) {
            if (tbody) tbody.innerHTML = `<tr><td colspan="9" class="text-center py-4 text-danger"><i class="bi bi-exclamation-triangle me-2"></i>${res.error}</td></tr>`;
            return;
        }

        const payload = res.data;
        this.data = Array.isArray(payload) ? payload : (payload.results || []);
        this.totalCount = payload.count || this.data.length;
        this.render();
        this.renderPagination();
    },

    render() {
        const tbody = document.getElementById('inspections-table-body');
        if (!tbody) return;

        if (this.data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center py-5 text-muted"><i class="bi bi-camera fs-3 d-block mb-2"></i>No inspections found.</td></tr>';
            return;
        }

        tbody.innerHTML = this.data.map(ins => {
            const cls = (ins.predicted_class || '').toLowerCase();
            const classBadge = cls === 'normal'
                ? '<span class="badge-result badge-normal"><i class="bi bi-check-circle-fill me-1"></i>Normal</span>'
                : cls === 'defective'
                    ? '<span class="badge-result badge-defective"><i class="bi bi-x-circle-fill me-1"></i>Defective</span>'
                    : `<span class="badge bg-secondary text-white">${escHtml(ins.predicted_class || '—')}</span>`;

            const conf = ins.confidence != null
                ? `<div class="confidence-bar-wrap"><div class="confidence-bar" style="width:${Math.round(ins.confidence * 100)}%;background:${cls === 'defective' ? '#ef4444' : '#22c55e'};"></div></div><small>${(ins.confidence * 100).toFixed(1)}%</small>`
                : '—';

            const reviewBadge = reviewPill(ins.review_status);
            const thumb = ins.image
                ? `<img src="${ins.image}" alt="thumb" class="insp-thumb" onerror="this.style.display='none'">`
                : '<span class="text-muted small">—</span>';

            return `
            <tr>
                <td><code class="text-cyan small">#${ins.id}</code></td>
                <td class="text-white small">${escHtml(ins.product_name || ins.product || '—')}</td>
                <td>${thumb}</td>
                <td>${classBadge}</td>
                <td>${conf}</td>
                <td>${reviewBadge}</td>
                <td class="text-muted small">${escHtml(ins.uploaded_by_name || ins.uploaded_by || '—')}</td>
                <td class="text-muted small">${formatDate(ins.created_at || ins.uploaded_at)}</td>
                <td class="text-end">
                    <button class="btn btn-sm btn-outline-info" onclick="InspectionsModule.openDetail(${ins.id})" title="View Detail">
                        <i class="bi bi-eye"></i>
                    </button>
                </td>
            </tr>`;
        }).join('');
    },

    renderPagination() {
        const container = document.getElementById('inspections-pagination');
        if (!container) return;
        const totalPages = Math.ceil(this.totalCount / this.pageSize);
        if (totalPages <= 1) { container.innerHTML = ''; return; }

        let html = '<nav><ul class="pagination pagination-sm justify-content-end mb-0">';
        html += `<li class="page-item ${this.currentPage === 1 ? 'disabled' : ''}"><a class="page-link" href="#" onclick="InspectionsModule.load(${this.currentPage - 1});return false;">‹</a></li>`;
        for (let i = 1; i <= Math.min(totalPages, 7); i++) {
            html += `<li class="page-item ${i === this.currentPage ? 'active' : ''}"><a class="page-link" href="#" onclick="InspectionsModule.load(${i});return false;">${i}</a></li>`;
        }
        html += `<li class="page-item ${this.currentPage === totalPages ? 'disabled' : ''}"><a class="page-link" href="#" onclick="InspectionsModule.load(${this.currentPage + 1});return false;">›</a></li>`;
        html += '</ul></nav>';
        container.innerHTML = html;
    },

    bindFilters() {
        const clsEl   = document.getElementById('insp-filter-class');
        const prodEl  = document.getElementById('insp-filter-product');
        const fromEl  = document.getElementById('insp-filter-date-from');
        const toEl    = document.getElementById('insp-filter-date-to');

        clsEl?.addEventListener('change',  (e) => { this.filters.predicted_class = e.target.value; this.load(1); });
        prodEl?.addEventListener('change', (e) => { this.filters.product          = e.target.value; this.load(1); });
        fromEl?.addEventListener('change', (e) => { this.filters.date_from        = e.target.value; this.load(1); });
        toEl?.addEventListener('change',   (e) => { this.filters.date_to          = e.target.value; this.load(1); });

        document.getElementById('insp-filter-reset')?.addEventListener('click', () => {
            this.filters = { predicted_class: '', status: '', product: '', date_from: '', date_to: '' };
            if (clsEl)  clsEl.value  = '';
            if (prodEl) prodEl.value = '';
            if (fromEl) fromEl.value = '';
            if (toEl)   toEl.value   = '';
            this.load(1);
        });
    },

    async openDetail(id) {
        const modal = document.getElementById('inspectionDetailModal');
        const body  = document.getElementById('inspection-detail-body');
        if (!modal || !body) return;

        body.innerHTML = '<div class="text-center py-4"><span class="spinner-border spinner-border-sm me-2"></span>Loading…</div>';
        bootstrap.Modal.getOrCreateInstance(modal).show();

        const res = await MMA_API.inspections.getById(id);
        if (!res.ok) {
            body.innerHTML = `<div class="alert alert-danger"><i class="bi bi-exclamation-triangle me-2"></i>${res.error}</div>`;
            return;
        }

        const ins = res.data;
        const cls = (ins.predicted_class || '').toLowerCase();
        body.innerHTML = `
            <div class="row g-3">
                <div class="col-md-5 text-center">
                    ${ins.image ? `<img src="${ins.image}" class="img-fluid rounded border border-secondary mb-2" style="max-height:280px;object-fit:contain;" onerror="this.parentElement.innerHTML='<div class=text-muted>No image preview</div>'">` : '<div class="text-muted py-5">No image available</div>'}
                </div>
                <div class="col-md-7">
                    <table class="table table-sm table-dark table-borderless small">
                        <tr><th class="text-muted w-40">Inspection ID</th><td><code>#${ins.id}</code></td></tr>
                        <tr><th class="text-muted">Product</th><td>${escHtml(ins.product_name || ins.product || '—')}</td></tr>
                        <tr><th class="text-muted">AI Prediction</th><td>
                            ${cls === 'normal'
                                ? '<span class="badge-result badge-normal"><i class="bi bi-check-circle-fill me-1"></i>Normal</span>'
                                : cls === 'defective'
                                    ? '<span class="badge-result badge-defective"><i class="bi bi-x-circle-fill me-1"></i>Defective</span>'
                                    : escHtml(ins.predicted_class || '—')}
                        </td></tr>
                        <tr><th class="text-muted">Confidence</th><td>${ins.confidence != null ? `${(ins.confidence * 100).toFixed(2)}%` : '—'}</td></tr>
                        <tr><th class="text-muted">Status</th><td>${escHtml(ins.status || '—')}</td></tr>
                        <tr><th class="text-muted">Uploaded By</th><td>${escHtml(ins.uploaded_by_name || ins.uploaded_by || '—')}</td></tr>
                        <tr><th class="text-muted">Date</th><td>${formatDate(ins.created_at || ins.uploaded_at)}</td></tr>
                    </table>
                    ${ins.supervisor_review ? `
                    <div class="mt-3 p-3 rounded" style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);">
                        <h6 class="text-white mb-2"><i class="bi bi-clipboard2-check me-1 text-info"></i>Supervisor Review</h6>
                        <table class="table table-sm table-dark table-borderless small mb-0">
                            <tr><th class="text-muted">Decision</th><td>${reviewPill(ins.supervisor_review.decision || ins.review_status)}</td></tr>
                            <tr><th class="text-muted">Reviewer</th><td>${escHtml(ins.supervisor_review.reviewer_name || '—')}</td></tr>
                            <tr><th class="text-muted">Comments</th><td>${escHtml(ins.supervisor_review.comments || '—')}</td></tr>
                            <tr><th class="text-muted">Reviewed At</th><td>${formatDate(ins.supervisor_review.created_at)}</td></tr>
                        </table>
                    </div>` : '<p class="text-muted small mt-2"><i class="bi bi-hourglass me-1"></i>No supervisor review yet.</p>'}
                </div>
            </div>`;
    }
};

/* ─────────────────────────────────────────────
   Batches Module
   ───────────────────────────────────────────── */
const BatchesModule = {
    data: [],
    currentPage: 1,
    totalCount: 0,
    pageSize: 20,
    filters: { status: '', product: '' },

    init() {
        this.bindFilters();
        this.load();
    },

    async load(page = 1) {
        this.currentPage = page;
        const tbody = document.getElementById('batches-table-body');
        if (tbody) tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-muted"><span class="spinner-border spinner-border-sm me-2"></span>Loading batches…</td></tr>';

        const params = { page };
        if (this.filters.status)  params.status  = this.filters.status;
        if (this.filters.product) params.product = this.filters.product;

        const res = await MMA_API.inspections.batches(params);
        if (!res.ok) {
            if (tbody) tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-danger"><i class="bi bi-exclamation-triangle me-2"></i>${res.error}</td></tr>`;
            return;
        }

        const payload = res.data;
        this.data = Array.isArray(payload) ? payload : (payload.results || []);
        this.totalCount = payload.count || this.data.length;
        this.render();
        this.renderPagination();
    },

    render() {
        const tbody = document.getElementById('batches-table-body');
        if (!tbody) return;

        if (this.data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center py-5 text-muted"><i class="bi bi-stack fs-3 d-block mb-2"></i>No batches found.</td></tr>';
            return;
        }

        tbody.innerHTML = this.data.map(b => {
            const total     = b.total_images     || 0;
            const completed = b.completed_images || 0;
            const failed    = b.failed_images    || 0;
            const pct       = total > 0 ? Math.round((completed / total) * 100) : 0;

            const statusPill = batchStatusPill(b.status);

            return `
            <tr>
                <td><code class="text-cyan small">#${b.id}</code></td>
                <td class="text-white small">${escHtml(b.product_name || b.registered_product || '—')}</td>
                <td class="text-center">${total}</td>
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <div class="progress flex-grow-1" style="height:6px;background:rgba(255,255,255,0.1);">
                            <div class="progress-bar bg-success" style="width:${pct}%"></div>
                        </div>
                        <small class="text-muted">${completed}/${total}</small>
                    </div>
                </td>
                <td><span class="text-danger small">${failed}</span></td>
                <td>${statusPill}</td>
                <td class="text-muted small">${formatDate(b.created_at)}</td>
                <td class="text-end">
                    <button class="btn btn-sm btn-outline-info" onclick="BatchesModule.openDetail(${b.id})" title="View Detail">
                        <i class="bi bi-eye"></i>
                    </button>
                </td>
            </tr>`;
        }).join('');
    },

    renderPagination() {
        const container = document.getElementById('batches-pagination');
        if (!container) return;
        const totalPages = Math.ceil(this.totalCount / this.pageSize);
        if (totalPages <= 1) { container.innerHTML = ''; return; }

        let html = '<nav><ul class="pagination pagination-sm justify-content-end mb-0">';
        html += `<li class="page-item ${this.currentPage === 1 ? 'disabled' : ''}"><a class="page-link" href="#" onclick="BatchesModule.load(${this.currentPage - 1});return false;">‹</a></li>`;
        for (let i = 1; i <= Math.min(totalPages, 7); i++) {
            html += `<li class="page-item ${i === this.currentPage ? 'active' : ''}"><a class="page-link" href="#" onclick="BatchesModule.load(${i});return false;">${i}</a></li>`;
        }
        html += `<li class="page-item ${this.currentPage === totalPages ? 'disabled' : ''}"><a class="page-link" href="#" onclick="BatchesModule.load(${this.currentPage + 1});return false;">›</a></li>`;
        html += '</ul></nav>';
        container.innerHTML = html;
    },

    bindFilters() {
        const statusEl = document.getElementById('batches-filter-status');
        const prodEl   = document.getElementById('batches-filter-product');

        statusEl?.addEventListener('change', (e) => { this.filters.status  = e.target.value; this.load(1); });
        prodEl?.addEventListener('change',   (e) => { this.filters.product = e.target.value; this.load(1); });

        document.getElementById('batches-filter-reset')?.addEventListener('click', () => {
            this.filters = { status: '', product: '' };
            if (statusEl) statusEl.value = '';
            if (prodEl)   prodEl.value   = '';
            this.load(1);
        });
    },

    async openDetail(id) {
        const modal = document.getElementById('batchDetailModal');
        const body  = document.getElementById('batch-detail-body');
        if (!modal || !body) return;

        body.innerHTML = '<div class="text-center py-4"><span class="spinner-border spinner-border-sm me-2"></span>Loading…</div>';
        bootstrap.Modal.getOrCreateInstance(modal).show();

        const res = await MMA_API.inspections.batchById(id);
        if (!res.ok) {
            body.innerHTML = `<div class="alert alert-danger">${res.error}</div>`;
            return;
        }

        const b = res.data;
        const images = b.images || b.inspection_images || [];
        const imagesHtml = images.length > 0
            ? images.map(img => {
                const cls = (img.predicted_class || '').toLowerCase();
                return `
                <div class="batch-image-card">
                    ${img.image ? `<img src="${img.image}" alt="img" onerror="this.style.display='none'">` : ''}
                    <div class="batch-image-meta">
                        ${cls === 'normal'
                            ? '<span class="badge-result badge-normal" style="font-size:0.65rem;">Normal</span>'
                            : cls === 'defective'
                                ? '<span class="badge-result badge-defective" style="font-size:0.65rem;">Defective</span>'
                                : '<span class="badge bg-secondary" style="font-size:0.65rem;">—</span>'}
                        <span class="text-muted" style="font-size:0.65rem;">${img.confidence != null ? (img.confidence * 100).toFixed(1) + '%' : ''}</span>
                    </div>
                </div>`;
            }).join('')
            : '<p class="text-muted">No images in this batch.</p>';

        body.innerHTML = `
            <div class="row g-3 mb-3">
                <div class="col-6 col-md-3"><div class="glass-panel text-center py-2"><div class="text-muted small">Total</div><div class="fw-bold text-white fs-5">${b.total_images || 0}</div></div></div>
                <div class="col-6 col-md-3"><div class="glass-panel text-center py-2"><div class="text-muted small">Completed</div><div class="fw-bold text-success fs-5">${b.completed_images || 0}</div></div></div>
                <div class="col-6 col-md-3"><div class="glass-panel text-center py-2"><div class="text-muted small">Failed</div><div class="fw-bold text-danger fs-5">${b.failed_images || 0}</div></div></div>
                <div class="col-6 col-md-3"><div class="glass-panel text-center py-2"><div class="text-muted small">Status</div><div class="mt-1">${batchStatusPill(b.status)}</div></div></div>
            </div>
            <div class="batch-images-grid">${imagesHtml}</div>`;
    }
};

/* ─────────────────────────────────────────────
   Shared helpers
   ───────────────────────────────────────────── */
function reviewPill(status) {
    if (!status) return '<span class="text-muted small">—</span>';
    const map = {
        'approved':       'status-active',
        'rejected':       'status-offline',
        'needs_further':  'status-maintenance',
        'pending':        'status-pending',
    };
    const cls = map[status.toLowerCase()] || 'status-pending';
    const label = status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    return `<span class="status-pill ${cls}">${label}</span>`;
}

function batchStatusPill(status) {
    if (!status) return '<span class="text-muted small">—</span>';
    const map = {
        'pending':    'status-pending',
        'processing': 'status-maintenance',
        'completed':  'status-active',
        'failed':     'status-offline',
        'partial':    'status-maintenance',
    };
    const cls = map[status.toLowerCase()] || 'status-pending';
    const label = status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    return `<span class="status-pill ${cls}">${label}</span>`;
}

window.InspectionsModule = InspectionsModule;
window.BatchesModule = BatchesModule;

