import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { customersApi, licensesApi, featuresApi, getToken, getBaseUrl } from '../services/api';

const AppContext = createContext(null);

// All feature codes the portal can issue, with friendly labels.
// Order shown in the Generate page.
export const FEATURES = [
  { code: 'AZURE_STORAGE',     label: 'Azure Blob Storage' },
  { code: 'AZURE_FILE_SHARE',  label: 'Azure File Share' },
  { code: 'S3_STORAGE',        label: 'Amazon S3 Storage' },
  { code: 'GCP_STORAGE',       label: 'Google Cloud Storage' },
  { code: 'MASKING',           label: 'Data Masking' },
  { code: 'DB_MASKING',        label: 'Database Masking' },
  { code: 'DELETION',          label: 'Data Deletion' },
  { code: 'BULK_UPLOAD',       label: 'Bulk Upload' },
  { code: 'AI_CLASSIFICATION', label: 'AI Classification' },
  { code: 'AUDIT',             label: 'Audit Logging' },
  { code: 'REPORTING',         label: 'Reporting' },
];

export function AppProvider({ children }) {
  const [customers, setCustomers] = useState([]);
  const [licenses, setLicenses]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [toasts, setToasts]       = useState([]);

  // ── Toast ──────────────────────────────────────────────────────────────────
  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  // ── Initial load ────────────────────────────────────────────────────────────
  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [custRes, licRes] = await Promise.all([
        customersApi.list({ page: 1, page_size: 200 }),
        licensesApi.list({ page: 1, page_size: 200 }),
      ]);
      setCustomers(custRes.items || []);
      setLicenses(licRes.items   || []);
    } catch (err) {
      addToast('Failed to load data: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { loadAll(); }, [loadAll]);

  // ── Customers ────────────────────────────────────────────────────────────────
  const addCustomer = useCallback(async (data) => {
    const created = await customersApi.create(data);
    setCustomers(prev => [created, ...prev]);
    addToast(`Customer "${created.name}" added`, 'success');
    return created;
  }, [addToast]);

  // ── Licenses ─────────────────────────────────────────────────────────────────
  // `data` is the LicenseCreate body. `selectedFeatures` (optional) is an array
  // of feature codes that should be enabled; any feature not listed is disabled.
  const addLicense = useCallback(async (data, selectedFeatures) => {
    const created = await licensesApi.create(data);

    // Apply the admin's feature selection. The backend attaches a default set of
    // flags on create, so we override them to match exactly what was chosen.
    if (Array.isArray(selectedFeatures)) {
      const chosen = new Set(selectedFeatures);
      const payload = FEATURES.map(f => ({
        feature_code: f.code,
        enabled: chosen.has(f.code),
      }));
      await featuresApi.bulkUpdate(created.id, payload);
    }

    const detail = await licensesApi.get(created.id);
    setLicenses(prev => [detail, ...prev]);
    addToast('License generated', 'success');
    return detail;
  }, [addToast]);

  const renewLicense = useCallback(async (id, new_expiry_date) => {
    const updated = await licensesApi.renew(id, new_expiry_date);
    setLicenses(prev => prev.map(l => l.id === id ? updated : l));
    addToast('License renewed', 'success');
    return updated;
  }, [addToast]);

  // Update a license's editable fields and (optionally) its feature flags.
  // `data` is a LicenseUpdate body (max_users, max_storage_accounts, grace_days,
  // notes…). `selectedFeatures` (optional) is an array of feature codes to enable;
  // any feature not listed is disabled. Returns the refreshed detail object.
  const updateLicense = useCallback(async (id, data, selectedFeatures) => {
    await licensesApi.update(id, data);

    if (Array.isArray(selectedFeatures)) {
      const chosen = new Set(selectedFeatures);
      const payload = FEATURES.map(f => ({
        feature_code: f.code,
        enabled: chosen.has(f.code),
      }));
      await featuresApi.bulkUpdate(id, payload);
    }

    const detail = await licensesApi.get(id);
    setLicenses(prev => prev.map(l => l.id === id ? detail : l));
    addToast('License updated', 'success');
    return detail;
  }, [addToast]);

  const revokeLicense = useCallback(async (id) => {
    const res = await fetch(`${getBaseUrl()}/licenses/${id}/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    });
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try { const j = await res.json(); detail = j.detail || detail; } catch (_) {}
      throw new Error(detail);
    }
    // download the signed revocation file
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const fileName = match ? match[1] : `REVOCATION_${id}.json`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName; a.click();
    URL.revokeObjectURL(url);

    const refreshed = await licensesApi.get(id);
    setLicenses(prev => prev.map(l => l.id === id ? refreshed : l));
    addToast('License revoked — revocation file downloaded.', 'info');
    return refreshed;
  }, [addToast]);

  // Download the signed LICENSE_KEY.json for an active license
  const downloadLicense = useCallback(async (id, licenseId) => {
    try {
      const res = await fetch(licensesApi.download(id), {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try { const j = await res.json(); detail = j.detail || detail; } catch (_) {}
        throw new Error(detail);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `LICENSE_KEY_${licenseId || id}.json`; a.click();
      URL.revokeObjectURL(url);
      addToast('LICENSE_KEY.json downloaded', 'success');
    } catch (err) {
      addToast('Download failed: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  return (
    <AppContext.Provider value={{
      customers, licenses, loading, toasts,
      addToast,
      addCustomer,
      addLicense, renewLicense, revokeLicense, updateLicense, downloadLicense,
      loadAll,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
