/**
 * supervisor_reviews.js
 * Phase 2 – Supervisor Review Monitoring Module
 */

'use strict';

const ReviewsModule = {
    data: [],
    currentPage: 1,
    totalCount: 0,
    pageSize: 20,
    filters: { decision: '' },

    init() {
        this.bindFilters();
        this.load();
        this.loadStats();
    },

    /* ── Stats Cards ── */
    async loadStats() {
        const res = await MMA_API.supervisor.reviews({ page_size: 1000 });
        if (!res.ok) return;
        const all = Array.isArray(res.data) ? res.data : (res.data.results || []);

        const count = (dec) => all.filter(r => (r.decision || '').toLowerCase() === dec).length;
        const pending  = all.filter(r => !r.decision || r.decision === 'pending').length;
        const approved = count('approved');
        const rejected = count('rejected');
        const needs    = count('needs_further');

        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('reviews-stat-pending',  pending);
        set('reviews-stat-approved', approved);
        set('reviews-stat-rejected', rejected);
        set('reviews-stat-needs',    needs);
    },

    /* ── Load List ── */
    async load(page = 1) {
        this.currentPage = page;
        const tbody = document.getElementById('reviews-table-body');
        if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted"><span class="spinner-border spinner-border-sm me-2"></span>Loading reviews…</td></tr>';

        const params = { page };
        if (this.filters.decision) params.decision = this.filters.decision;

        const res = await MMA_API.supervisor.reviews(params);
        if (!res.ok) {
            if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-danger"><i class="bi bi-exclamation-triangle me-2"></i>${res.error}</td></tr>`;
            return;
        }

        const payload = res.data;
        this.data = Array.isArray(payload) ? payload : (payload.results || []);
        this.totalCount = payload.count || this.data.length;
        this.render();
        this.renderPagination();
    },

    render() {
        const tbody = document.getElementById('reviews-table-body');
        if (!tbody) return;

        if (this.data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-5 text-muted"><i class="bi bi-clipboard2-check fs-3 d-block mb-2"></i>No reviews found.</td></tr>';
            return;
        }

        tbody.innerHTML = this.data.map(r => {
            const decision = r.decision || 'pending';
            const decBadge = decisionPill(decision);

            return `
            <tr>
                <td><code class="text-cyan small">#${r.inspection || r.inspection_id || r.id}</code></td>
                <td class="text-white small">${escHtml(r.product_name || '—')}</td>
                <td>${decBadge}</td>
                <td class="text-white small">${escHtml(r.reviewer_name || r.reviewer || '—')}</td>
                <td class="text-muted small" style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escHtml(r.comments || '')}">
                    ${escHtml(r.comments || '—')}
                </td>
                <td class="text-muted small">${formatDate(r.created_at || r.reviewed_at)}</td>
            </tr>`;
        }).join('');
    },

    renderPagination() {
        const container = document.getElementById('reviews-pagination');
        if (!container) return;
        const totalPages = Math.ceil(this.totalCount / this.pageSize);
        if (totalPages <= 1) { container.innerHTML = ''; return; }

        let html = '<nav><ul class="pagination pagination-sm justify-content-end mb-0">';
        html += `<li class="page-item ${this.currentPage === 1 ? 'disabled' : ''}"><a class="page-link" href="#" onclick="ReviewsModule.load(${this.currentPage - 1});return false;">‹</a></li>`;
        for (let i = 1; i <= Math.min(totalPages, 7); i++) {
            html += `<li class="page-item ${i === this.currentPage ? 'active' : ''}"><a class="page-link" href="#" onclick="ReviewsModule.load(${i});return false;">${i}</a></li>`;
        }
        html += `<li class="page-item ${this.currentPage === totalPages ? 'disabled' : ''}"><a class="page-link" href="#" onclick="ReviewsModule.load(${this.currentPage + 1});return false;">›</a></li>`;
        html += '</ul></nav>';
        container.innerHTML = html;
    },

    bindFilters() {
        const decEl = document.getElementById('reviews-filter-decision');
        decEl?.addEventListener('change', (e) => { this.filters.decision = e.target.value; this.load(1); });

        document.getElementById('reviews-filter-reset')?.addEventListener('click', () => {
            this.filters.decision = '';
            if (decEl) decEl.value = '';
            this.load(1);
        });
    }
};

function decisionPill(decision) {
    const map = {
        'approved':       ['status-active',      'bi-check-circle-fill',  'Approved'],
        'rejected':       ['status-offline',      'bi-x-circle-fill',     'Rejected'],
        'needs_further':  ['status-maintenance',  'bi-arrow-repeat',       'Needs Further'],
        'pending':        ['status-pending',      'bi-hourglass-split',    'Pending'],
    };
    const [cls, icon, label] = map[decision.toLowerCase()] || ['status-pending', 'bi-circle', decision];
    return `<span class="status-pill ${cls}"><i class="bi ${icon} me-1"></i>${label}</span>`;
}

window.ReviewsModule = ReviewsModule;

