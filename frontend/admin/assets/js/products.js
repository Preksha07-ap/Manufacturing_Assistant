/**
 * products.js
 * Phase 2 – Product Management Module
 * Admin Dashboard: Full CRUD for products via Preksha's REST API
 */

'use strict';

/* ─────────────────────────────────────────────
   State
   ───────────────────────────────────────────── */
const ProductsModule = {
    data: [],
    currentPage: 1,
    totalCount: 0,
    pageSize: 20,
    filters: { search: '', category: '', status: '' },
    editingId: null,

    /* ── Init ── */
    init() {
        this.bindFilters();
        this.bindAddForm();
        this.bindEditForm();
        this.load();
    },

    /* ── Load list ── */
    async load(page = 1) {
        this.currentPage = page;
        const tbody = document.getElementById('products-table-body');
        if (tbody) tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-muted"><span class="spinner-border spinner-border-sm me-2"></span>Loading products…</td></tr>';

        const params = { page };
        if (this.filters.search)   params.search   = this.filters.search;
        if (this.filters.category) params.category = this.filters.category;
        if (this.filters.status)   params.status   = this.filters.status;

        const res = await MMA_API.products.list(params);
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

    /* ── Render table ── */
    render() {
        const tbody = document.getElementById('products-table-body');
        if (!tbody) return;

        if (this.data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center py-5 text-muted"><i class="bi bi-inbox fs-3 d-block mb-2"></i>No products found.</td></tr>';
            return;
        }

        tbody.innerHTML = this.data.map(p => {
            const statusPill = p.is_active
                ? '<span class="status-pill status-active"><span class="unified-status-dot dot-success me-1"></span>Active</span>'
                : '<span class="status-pill status-offline"><span class="unified-status-dot dot-danger me-1"></span>Inactive</span>';

            const toggleBtn = p.is_active
                ? `<button class="btn btn-sm btn-outline-warning ms-1" onclick="ProductsModule.deactivate(${p.id})" title="Deactivate"><i class="bi bi-pause-circle"></i></button>`
                : `<button class="btn btn-sm btn-outline-success ms-1" onclick="ProductsModule.activate(${p.id})" title="Activate"><i class="bi bi-play-circle"></i></button>`;

            return `
            <tr class="${p.is_active ? '' : 'opacity-60'}">
                <td><code class="text-cyan">${escHtml(p.product_id || p.id)}</code></td>
                <td class="fw-semibold text-white">${escHtml(p.name)}</td>
                <td><span class="text-white-50">${escHtml(p.code || '—')}</span></td>
                <td><span class="badge bg-secondary-subtle text-white border border-secondary border-opacity-25">${escHtml(p.category || '—')}</span></td>
                <td>${statusPill}</td>
                <td class="text-muted small">${formatDate(p.created_at)}</td>
                <td class="text-end">
                    <button class="btn btn-sm btn-outline-info" onclick="ProductsModule.openEdit(${p.id})" title="Edit">
                        <i class="bi bi-pencil"></i>
                    </button>
                    ${toggleBtn}
                </td>
            </tr>`;
        }).join('');
    },

    /* ── Pagination ── */
    renderPagination() {
        const container = document.getElementById('products-pagination');
        if (!container) return;
        const totalPages = Math.ceil(this.totalCount / this.pageSize);
        if (totalPages <= 1) { container.innerHTML = ''; return; }

        let html = '<nav><ul class="pagination pagination-sm justify-content-end mb-0">';
        html += `<li class="page-item ${this.currentPage === 1 ? 'disabled' : ''}"><a class="page-link" href="#" onclick="ProductsModule.load(${this.currentPage - 1});return false;">‹</a></li>`;
        for (let i = 1; i <= Math.min(totalPages, 7); i++) {
            html += `<li class="page-item ${i === this.currentPage ? 'active' : ''}"><a class="page-link" href="#" onclick="ProductsModule.load(${i});return false;">${i}</a></li>`;
        }
        html += `<li class="page-item ${this.currentPage === totalPages ? 'disabled' : ''}"><a class="page-link" href="#" onclick="ProductsModule.load(${this.currentPage + 1});return false;">›</a></li>`;
        html += '</ul></nav>';
        container.innerHTML = html;
    },

    /* ── Filters ── */
    bindFilters() {
        const searchEl   = document.getElementById('products-filter-search');
        const categoryEl = document.getElementById('products-filter-category');
        const statusEl   = document.getElementById('products-filter-status');

        let debounce;
        searchEl?.addEventListener('input', (e) => {
            clearTimeout(debounce);
            debounce = setTimeout(() => { this.filters.search = e.target.value.trim(); this.load(1); }, 350);
        });
        categoryEl?.addEventListener('change', (e) => { this.filters.category = e.target.value; this.load(1); });
        statusEl?.addEventListener('change',   (e) => { this.filters.status   = e.target.value; this.load(1); });

        document.getElementById('products-filter-reset')?.addEventListener('click', () => {
            this.filters = { search: '', category: '', status: '' };
            if (searchEl)   searchEl.value   = '';
            if (categoryEl) categoryEl.value = '';
            if (statusEl)   statusEl.value   = '';
            this.load(1);
        });
    },

    /* ── Add Product form ── */
    bindAddForm() {
        const form = document.getElementById('add-product-form');
        if (!form) return;
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = form.querySelector('[type=submit]');
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Saving…';

            const data = {
                name:        form.elements['productName']?.value?.trim(),
                code:        form.elements['productCode']?.value?.trim(),
                category:    form.elements['productCategory']?.value?.trim(),
                description: form.elements['productDescription']?.value?.trim(),
                is_active:   form.elements['productStatus']?.value === 'true'
            };

            const res = await MMA_API.products.create(data);
            btn.disabled = false;
            btn.innerHTML = '<i class="bi bi-plus-circle me-1"></i>Register Product';

            if (res.ok) {
                showToast('Product registered successfully.', 'success');
                form.reset();
                bootstrap.Modal.getInstance(document.getElementById('addProductModal'))?.hide();
                this.load(1);
            } else {
                showToast('Error: ' + res.error, 'danger');
            }
        });
    },

    /* ── Edit Product ── */
    async openEdit(id) {
        this.editingId = id;
        const res = await MMA_API.products.getById(id);
        if (!res.ok) { showToast('Could not load product: ' + res.error, 'danger'); return; }
        const p = res.data;

        const form = document.getElementById('edit-product-form');
        if (!form) return;
        form.elements['editProductName'].value        = p.name || '';
        form.elements['editProductCode'].value        = p.code || '';
        form.elements['editProductCategory'].value    = p.category || '';
        form.elements['editProductDescription'].value = p.description || '';
        form.elements['editProductStatus'].value      = p.is_active ? 'true' : 'false';

        bootstrap.Modal.getOrCreateInstance(document.getElementById('editProductModal')).show();
    },

    bindEditForm() {
        const form = document.getElementById('edit-product-form');
        if (!form) return;
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!this.editingId) return;
            const btn = form.querySelector('[type=submit]');
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Saving…';

            const data = {
                name:        form.elements['editProductName']?.value?.trim(),
                code:        form.elements['editProductCode']?.value?.trim(),
                category:    form.elements['editProductCategory']?.value?.trim(),
                description: form.elements['editProductDescription']?.value?.trim(),
                is_active:   form.elements['editProductStatus']?.value === 'true'
            };

            const res = await MMA_API.products.update(this.editingId, data);
            btn.disabled = false;
            btn.innerHTML = '<i class="bi bi-save me-1"></i>Save Changes';

            if (res.ok) {
                showToast('Product updated.', 'success');
                bootstrap.Modal.getInstance(document.getElementById('editProductModal'))?.hide();
                this.load(this.currentPage);
            } else {
                showToast('Error: ' + res.error, 'danger');
            }
        });
    },

    /* ── Activate / Deactivate ── */
    async activate(id) {
        if (!confirm('Activate this product for new inspections?')) return;
        const res = await MMA_API.products.activate(id);
        if (res.ok) { showToast('Product activated.', 'success'); this.load(this.currentPage); }
        else showToast('Error: ' + res.error, 'danger');
    },

    async deactivate(id) {
        if (!confirm('Deactivate this product? It will no longer accept new inspections.')) return;
        const res = await MMA_API.products.deactivate(id);
        if (res.ok) { showToast('Product deactivated.', 'warning'); this.load(this.currentPage); }
        else showToast('Error: ' + res.error, 'danger');
    }
};

window.ProductsModule = ProductsModule;

