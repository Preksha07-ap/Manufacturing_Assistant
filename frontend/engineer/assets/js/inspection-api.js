/**
 * inspection-api.js
 * Engineer-side API helper for Phase 2 inspection endpoints.
 * Uses the same auth token pattern as the existing engineer script.js.
 */

const INSPECTION_API = (() => {
  const BASE_URL = 'http://localhost:8000/api';

  function getAuthHeaders() {
    try {
      const raw = sessionStorage.getItem('mma_auth_session');
      if (raw) {
        const session = JSON.parse(raw);
        if (session && session.token) {
          return {
            'Authorization': `Token ${session.token}`,
            'X-Requested-With': 'XMLHttpRequest'
          };
        }
      }
    } catch (e) { /* ignore */ }
    // Fallback dev token
    return {
      'Authorization': 'Token 6e2571b57bb57498164fe20b62d7804d7a4f35cf',
      'X-Requested-With': 'XMLHttpRequest'
    };
  }

  async function request(method, path, options = {}) {
    const headers = { ...getAuthHeaders(), ...(options.headers || {}) };
    const config = { method, headers };
    if (options.body) config.body = options.body;

    const resp = await fetch(`${BASE_URL}${path}`, config);

    if (!resp.ok) {
      let errMsg = `HTTP ${resp.status}`;
      try {
        const data = await resp.json();
        errMsg = data.detail || data.error || JSON.stringify(data);
      } catch (_) {}
      throw new Error(errMsg);
    }

    const ct = resp.headers.get('content-type') || '';
    if (ct.includes('application/json')) return resp.json();
    return resp.text();
  }

  return {
    // ----------------------------------------------------------------
    // Products
    // ----------------------------------------------------------------
    products: {
      list(isActiveOnly = true) {
        const qs = isActiveOnly ? '?is_active=true' : '';
        return request('GET', `/products/${qs}`);
      }
    },

    // ----------------------------------------------------------------
    // Single Inspection
    // ----------------------------------------------------------------
    inspection: {
      single(formData) {
        return request('POST', '/inspection/single/', { body: formData });
      },
      history(params = {}) {
        const qs = new URLSearchParams(params).toString();
        return request('GET', `/inspection/history/${qs ? '?' + qs : ''}`);
      },
      getById(id) {
        return request('GET', `/inspection/${id}/`);
      }
    },

    // ----------------------------------------------------------------
    // Batch Inspection
    // ----------------------------------------------------------------
    batch: {
      create(formData) {
        return request('POST', '/inspection/batches/', { body: formData });
      },
      list(params = {}) {
        const qs = new URLSearchParams(params).toString();
        return request('GET', `/inspection/batches/${qs ? '?' + qs : ''}`);
      },
      getById(id) {
        return request('GET', `/inspection/batches/${id}/`);
      }
    },

    // ----------------------------------------------------------------
    // Analytics overview (for KPI cards)
    // ----------------------------------------------------------------
    analytics: {
      overview() {
        return request('GET', '/analytics/overview/');
      }
    }
  };
})();

window.INSPECTION_API = INSPECTION_API;

