import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { customersApi, licensesApi, deploymentsApi, auditApi, featuresApi, getToken, getBaseUrl } from '../services/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [customers, setCustomers]     = useState([]);
  const [licenses, setLicenses]       = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [auditLogs, setAuditLogs]     = useState([]);
  const [dashStats, setDashStats]     = useState(null);
  const [loading, setLoading]         = useState(true);
  const [toasts, setToasts]           = useState([]);

  // ── Toast ────────────────────────────────────────────────────────────────────
  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  // ── Initial data load ────────────────────────────────────────────────────────
  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [custRes, licRes, depRes, audRes] = await Promise.all([
        customersApi.list({ page: 1, page_size: 200 }),
        licensesApi.list({ page: 1, page_size: 200 }),
        deploymentsApi.list({ page: 1, page_size: 200 }),
        auditApi.list({ page: 1, page_size: 200 }),
      ]);
      setCustomers(custRes.items  || []);
      setLicenses(licRes.items    || []);
      setDeployments(depRes.items || []);
      setAuditLogs(audRes.items   || []);
    } catch (err) {
      addToast('Failed to load data: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { loadAll(); }, [loadAll]);

  // ── Customers ────────────────────────────────────────────────────────────────
  const addCustomer = useCallback(async (data) => {
    try {
      const created = await customersApi.create(data);
      setCustomers(prev => [created, ...prev]);
      addToast(`Customer "${created.name}" registered`, 'success');
      return created;
    } catch (err) {
      addToast('Failed to create customer: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  const updateCustomer = useCallback(async (id, data) => {
    try {
      const updated = await customersApi.update(id, data);
      setCustomers(prev => prev.map(c => c.id === id ? updated : c));
      addToast('Customer updated', 'success');
      return updated;
    } catch (err) {
      addToast('Failed to update customer: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  const deleteCustomer = useCallback(async (id) => {
    try {
      await customersApi.delete(id);
      setCustomers(prev => prev.map(c => c.id === id ? { ...c, is_active: false } : c));
      addToast('Customer deactivated', 'info');
    } catch (err) {
      addToast('Failed to delete customer: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  // ── Licenses ─────────────────────────────────────────────────────────────────
  const addLicense = useCallback(async (data) => {
    try {
      const created = await licensesApi.create(data);
      // also load its features
      const detail = await licensesApi.get(created.id);
      setLicenses(prev => [detail, ...prev]);
      addToast('License created', 'success');
      return detail;
    } catch (err) {
      addToast('Failed to create license: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  const renewLicense = useCallback(async (id, new_expiry_date) => {
    try {
      const updated = await licensesApi.renew(id, new_expiry_date);
      setLicenses(prev => prev.map(l => l.id === id ? updated : l));
      addToast('License renewed', 'success');
      return updated;
    } catch (err) {
      addToast('Failed to renew license: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  const revokeLicense = useCallback(async (id) => {
    try {
      // The revoke endpoint returns a signed revocation file (binary download),
      // not a LicenseOut JSON. Handle as a fetch + blob save, then refresh state.
      const res = await fetch(`${getBaseUrl()}/licenses/${id}/revoke`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
      });

      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try { const j = await res.json(); detail = j.detail || detail; } catch (_) {}
        throw new Error(detail);
      }

      // Trigger browser download of the revocation file
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const fileNameMatch = disposition.match(/filename="([^"]+)"/);
      const fileName = fileNameMatch ? fileNameMatch[1] : `REVOCATION_${id}.json`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);

      // Fetch the updated license record (status = REVOKED) to refresh table
      const refreshed = await licensesApi.get(id);
      setLicenses(prev => prev.map(l => l.id === id ? refreshed : l));

      addToast('License revoked. Revocation file downloaded — deliver it to the client.', 'info');
      return refreshed;
    } catch (err) {
      addToast('Failed to revoke license: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  // ── Feature Flags ─────────────────────────────────────────────────────────────
  const updateFeatures = useCallback(async (licenseId, features) => {
    try {
      const updated = await featuresApi.bulkUpdate(licenseId, features);
      setLicenses(prev => prev.map(l =>
        l.id === licenseId ? { ...l, features: updated } : l
      ));
      addToast('Feature flags updated', 'success');
      return updated;
    } catch (err) {
      addToast('Failed to update features: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  const toggleFeature = useCallback(async (licenseId, code, enabled) => {
    try {
      const updated = await featuresApi.toggle(licenseId, code, enabled);
      setLicenses(prev => prev.map(l =>
        l.id === licenseId
          ? { ...l, features: (l.features || []).map(f => f.feature_code === code ? updated : f) }
          : l
      ));
      addToast(`Feature ${code} ${enabled ? 'enabled' : 'disabled'}`, 'success');
      return updated;
    } catch (err) {
      addToast('Failed to toggle feature: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  // ── Deployments ───────────────────────────────────────────────────────────────
  const addDeployment = useCallback(async (data) => {
    try {
      const created = await deploymentsApi.create(data);
      setDeployments(prev => [created, ...prev]);
      addToast('Deployment registered', 'success');
      return created;
    } catch (err) {
      addToast('Failed to register deployment: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  const updateDeployment = useCallback(async (id, data) => {
    try {
      const updated = await deploymentsApi.update(id, data);
      setDeployments(prev => prev.map(d => d.id === id ? updated : d));
      addToast('Deployment updated', 'success');
      return updated;
    } catch (err) {
      addToast('Failed to update deployment: ' + err.message, 'error');
      throw err;
    }
  }, [addToast]);

  // ── Refresh helpers ───────────────────────────────────────────────────────────
  const refreshAudit = useCallback(async (params) => {
    try {
      const res = await auditApi.list({ page: 1, page_size: 200, ...params });
      setAuditLogs(res.items || []);
      return res;
    } catch (err) {
      addToast('Failed to load audit logs: ' + err.message, 'error');
    }
  }, [addToast]);

  // ── Derived helpers for pages that still need "clients" shaped data ───────────
  // Maps API license+customer data into a flat shape the remaining pages expect
  const clients = customers.map(cust => {
    // find the most recent active license for this customer
    const custLicenses = licenses.filter(l => l.customer_id === cust.id);
    const activeLic = custLicenses.find(l => l.status === 'ACTIVE')
      || custLicenses.find(l => l.status === 'GRACE')
      || custLicenses[0];

    // find deployment
    const dep = deployments.find(d => d.customer_id === cust.id);

    return {
      // identity
      id: cust.id,
      orgName: cust.name,
      code: cust.code,
      country: cust.country,
      phone: cust.phone,
      itAdminName: cust.contact_name,
      itAdminEmail: cust.contact_email,
      billingEmail: cust.contact_email,       // not separate in API yet
      industry: cust.industry,
      // subscription
      tier: (cust.tier || 'STARTER').toLowerCase(),
      status: activeLic
        ? activeLic.status.toLowerCase()
        : (cust.is_active ? 'active' : 'revoked'),
      contractStart: activeLic?.issued_date?.slice(0, 10) || '',
      contractEnd:   activeLic?.expiry_date?.slice(0, 10) || '',
      graceDays:     activeLic?.grace_days ?? 30,
      maxUsersOverride: activeLic?.max_users || null,
      maxStorageOverride: activeLic?.max_storage_accounts || null,
      notes: activeLic?.notes || '',
      // license
      licenseId: activeLic?.id || null,
      licenseKey: activeLic?.license_json
        ? JSON.parse(activeLic.license_json || '{}')?.signature || ''
        : '',
      features: activeLic?.features || [],
      // deployment
      deploymentId: dep?.deployment_id || cust.code + '-PROD',
      deploymentDbId: dep?.id || null,
      appVersion: dep?.version || '',
      lastSeen: dep?.last_seen || null,
      authorisedDockerVersion: dep?.version || '',
      currentUsers: 0,                          // not tracked yet
    };
  });

  return (
    <AppContext.Provider value={{
      // raw API data
      customers, licenses, deployments, auditLogs, dashStats, loading,
      // mapped shape for legacy pages
      clients,
      toasts,
      addToast,
      // customer ops
      addCustomer, updateCustomer, deleteCustomer,
      // license ops
      addLicense, renewLicense, revokeLicense,
      // feature ops
      updateFeatures, toggleFeature,
      // deployment ops
      addDeployment, updateDeployment,
      // refresh
      refreshAudit, loadAll,
      // legacy aliases so existing pages don't break
      addClient: addCustomer,
      deleteClient: deleteCustomer,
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
