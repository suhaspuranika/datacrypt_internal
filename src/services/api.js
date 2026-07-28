// ─── API base ─────────────────────────────────────────────────────────────────
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8001';

// Exported so other modules (e.g. AppContext) can build fetch URLs directly
export const getBaseUrl = () => BASE_URL;

// ─── Token helpers ────────────────────────────────────────────────────────────
export const getToken = () => localStorage.getItem('dc_token');
export const setToken = (t) => localStorage.setItem('dc_token', t);
export const clearToken = () => localStorage.removeItem('dc_token');

// ─── Core fetch wrapper ───────────────────────────────────────────────────────
async function request(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (res.status === 401) {
    clearToken();
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try { const j = await res.json(); detail = j.detail || detail; } catch (_) {}
    throw new Error(detail);
  }

  if (res.status === 204) return null;
  return res.json();
}

const get  = (path, params) => {
  const qs = params ? '?' + new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  ).toString() : '';
  return request(path + qs);
};
const post   = (path, body) => request(path, { method: 'POST',   body: JSON.stringify(body) });
const put    = (path, body) => request(path, { method: 'PUT',    body: JSON.stringify(body) });
const del    = (path)       => request(path, { method: 'DELETE' });

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  login:          (email, password) => post('/auth/login', { email, password }),
  me:             ()                => get('/auth/me'),
  changePassword: (current_password, new_password) =>
                  post('/auth/change-password', { current_password, new_password }),
};

// ─── Dashboard ────────────────────────────────────────────────────────────────
export const dashboardApi = {
  stats: () => get('/dashboard/stats'),
};

// ─── Customers ────────────────────────────────────────────────────────────────
export const customersApi = {
  list:        (params) => get('/customers/', params),
  create:      (data)   => post('/customers/', data),
  get:         (id)     => get(`/customers/${id}`),
  update:      (id, data) => put(`/customers/${id}`, data),
  delete:      (id)     => del(`/customers/${id}`),
  licenses:    (id)     => get(`/customers/${id}/licenses`),
  deployments: (id)     => get(`/customers/${id}/deployments`),
};

// ─── Licenses ─────────────────────────────────────────────────────────────────
export const licensesApi = {
  list:             (params)              => get('/licenses/', params),
  create:           (data)               => post('/licenses/', data),
  get:              (id)                 => get(`/licenses/${id}`),
  update:           (id, data)           => put(`/licenses/${id}`, data),
  renew:            (id, new_expiry_date) => post(`/licenses/${id}/renew`, { new_expiry_date }),
  // revoke() returns the signed revocation file directly as a download response.
  // The caller must deliver this file to the client so they can replace their
  // LICENSE_KEY.json. Without this step, revocation has no effect on their server.
  revoke:           (id)                 => post(`/licenses/${id}/revoke`, {}),
  // Re-download the revocation file if the original revoke response was missed.
  revocationFile:   (id)                 => `${BASE_URL}/licenses/${id}/revocation-file`,
  download:         (id)                 => `${BASE_URL}/licenses/${id}/download`,
  expiring:         (days)               => get('/licenses/expiring', { days }),
};

// ─── Feature Flags ────────────────────────────────────────────────────────────
export const featuresApi = {
  list:        (licenseId)        => get(`/licenses/${licenseId}/features`),
  bulkUpdate:  (licenseId, features) =>
               put(`/licenses/${licenseId}/features`, { features }),
  toggle:      (licenseId, code, enabled) =>
               put(`/licenses/${licenseId}/features/${code}`, { enabled }),
};

// ─── Deployments ──────────────────────────────────────────────────────────────
export const deploymentsApi = {
  list:    (params) => get('/deployments/', params),
  create:  (data)   => post('/deployments/', data),
  get:     (id)     => get(`/deployments/${id}`),
  update:  (id, data) => put(`/deployments/${id}`, data),
  offline: (hours)  => get('/deployments/offline', { hours }),
};

// ─── Audit Logs ───────────────────────────────────────────────────────────────
export const auditApi = {
  list: (params) => get('/audit/', params),
};

// ─── Key Management ───────────────────────────────────────────────────────────
export const keysApi = {
  // Returns { private_key_exists, public_key_exists, keys_ready, public_key_pem }
  status:       ()  => get('/keys/status'),
  // Generates a new RSA-2048 key pair — SUPERADMIN only, invalidates all licenses
  generate:     ()  => post('/keys/generate', {}),
  // Returns raw PEM text for download — used to embed in client Docker images
  publicKeyUrl: ()  => `${BASE_URL}/keys/public-key`,
};
