import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { licensesApi } from '../services/api';
import { Key, RefreshCw, XCircle, Search, Eye, Download, Plus } from 'lucide-react';

export default function Licenses() {
  const { licenses, customers, addLicense, renewLicense, revokeLicense, loading } = useApp();
  const navigate = useNavigate();
  const [search, setSearch]             = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showCreate, setShowCreate]     = useState(false);
  const [showRenew, setShowRenew]       = useState(null);
  const [showRevoke, setShowRevoke]     = useState(null);
  const [newExpiry, setNewExpiry]       = useState('');
  const [saving, setSaving]             = useState(false);

  // create form state
  const [createForm, setCreateForm] = useState({
    customer_id: '', environment: 'PROD', expiry_date: '', grace_days: 30,
    max_users: 0, max_storage_accounts: 0, notes: '',
  });

  const now = Date.now();

  const enriched = licenses.map(l => {
    const cust = customers.find(c => c.id === l.customer_id);
    const daysLeft = Math.ceil((new Date(l.expiry_date) - now) / 86400000);
    return { ...l, customerName: cust?.name || '—', daysLeft };
  });

  const filtered = enriched.filter(l => {
    const q = search.toLowerCase();
    const matchSearch = !q
      || l.license_id?.toLowerCase().includes(q)
      || l.customerName?.toLowerCase().includes(q);
    const matchStatus = !filterStatus || l.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const expiringCount = licenses.filter(l => {
    if (l.status !== 'ACTIVE') return false;
    const d = (new Date(l.expiry_date) - now) / 86400000;
    return d > 0 && d <= 30;
  }).length;

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addLicense({
        ...createForm,
        customer_id: Number(createForm.customer_id),
        grace_days: Number(createForm.grace_days),
        max_users: Number(createForm.max_users),
        max_storage_accounts: Number(createForm.max_storage_accounts),
        expiry_date: new Date(createForm.expiry_date).toISOString(),
      });
      setShowCreate(false);
      setCreateForm({ customer_id: '', environment: 'PROD', expiry_date: '', grace_days: 30, max_users: 0, max_storage_accounts: 0, notes: '' });
    } finally {
      setSaving(false);
    }
  };

  const handleRenew = async () => {
    if (!newExpiry || !showRenew) return;
    setSaving(true);
    try {
      await renewLicense(showRenew.id, new Date(newExpiry).toISOString());
      setShowRenew(null); setNewExpiry('');
    } finally { setSaving(false); }
  };

  const handleRevoke = async () => {
    if (!showRevoke) return;
    setSaving(true);
    try {
      await revokeLicense(showRevoke.id);
      setShowRevoke(null);
    } finally { setSaving(false); }
  };

  const handleDownload = (licId) => {
    const url = licensesApi.download(licId);
    const token = localStorage.getItem('dc_token');
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `LICENSE_KEY_${licId}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
      });
  };

  const handleDownloadRevocation = (licId, licenseId) => {
    const token = localStorage.getItem('dc_token');
    const url = licensesApi.revocationFile(licId);
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `REVOCATION_${licenseId}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
      });
  };

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">License Management</div>
          <div className="page-subtitle">Generate, renew and revoke customer licenses</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={15} /> Create License
        </button>
      </div>

      {expiringCount > 0 && (
        <div style={{
          background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.3)',
          borderRadius: 'var(--radius-sm)', padding: '12px 16px',
          display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, marginBottom: 20,
        }}>
          <Key size={15} color="var(--accent)" />
          <span><strong>{expiringCount}</strong> license{expiringCount > 1 ? 's' : ''} expiring within 30 days.</span>
        </div>
      )}

      <div className="filter-row">
        <div className="search-bar" style={{ flex: 1, maxWidth: 320 }}>
          <Search size={14} className="search-icon" />
          <input className="input" placeholder="Search by license ID or customer…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="select" style={{ width: 160 }} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="GRACE">Grace Period</option>
          <option value="EXPIRED">Expired</option>
          <option value="REVOKED">Revoked</option>
        </select>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>License ID</th>
                <th>Customer</th>
                <th>Env</th>
                <th>Status</th>
                <th>Expiry</th>
                <th>Days Left</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7}>
                  <div className="empty-state"><Key size={28} /><p>No licenses found</p></div>
                </td></tr>
              ) : filtered.map(l => {
                const isExpiring = l.status === 'ACTIVE' && l.daysLeft > 0 && l.daysLeft <= 30;
                return (
                  <tr key={l.id}>
                    <td>
                      <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{l.license_id}</span>
                    </td>
                    <td style={{ fontWeight: 500 }}>{l.customerName}</td>
                    <td><span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{l.environment}</span></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div className={`dot dot-${(l.status ?? 'unknown').toLowerCase()}`} />
                        <span style={{ textTransform: 'capitalize', fontSize: 12 }}>{(l.status ?? 'unknown').toLowerCase()}</span>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                      {l.expiry_date?.slice(0, 10)}
                    </td>
                    <td>
                      <span style={{
                        fontSize: 12, fontWeight: 600,
                        color: l.daysLeft < 0 ? 'var(--red)' : isExpiring ? 'var(--amber)' : 'var(--text-secondary)',
                      }}>
                        {l.daysLeft < 0 ? `${Math.abs(l.daysLeft)}d ago` : `${l.daysLeft}d`}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button className="btn btn-sm btn-secondary btn-icon"
                          onClick={() => navigate(`/customers/${l.customer_id}`)} title="View customer">
                          <Eye size={12} />
                        </button>
                        {l.status !== 'REVOKED' && (
                          <button className="btn btn-sm btn-success"
                            onClick={() => { setShowRenew(l); setNewExpiry(l.expiry_date?.slice(0, 10)); }}>
                            <RefreshCw size={12} /> Renew
                          </button>
                        )}
                        {l.status !== 'REVOKED' && (
                          <button className="btn btn-sm btn-secondary"
                            onClick={() => handleDownload(l.id)} title="Download LICENSE_KEY.json">
                            <Download size={12} />
                          </button>
                        )}
                        {l.status === 'REVOKED' && (
                          <button className="btn btn-sm btn-secondary"
                            onClick={() => handleDownloadRevocation(l.id, l.license_id)}
                            title="Re-download revocation file to deliver to client">
                            <Download size={12} /> Revocation File
                          </button>
                        )}
                        {l.status !== 'REVOKED' && (
                          <button className="btn btn-sm btn-danger" onClick={() => setShowRevoke(l)}>
                            <XCircle size={12} /> Revoke
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create License Modal */}
      {showCreate && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Create License</h3>
              <button className="btn btn-icon btn-secondary" onClick={() => setShowCreate(false)}>✕</button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Customer *</label>
                    <select className="select" required value={createForm.customer_id}
                      onChange={e => setCreateForm(p => ({ ...p, customer_id: e.target.value }))}>
                      <option value="">Select customer…</option>
                      {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Environment</label>
                    <select className="select" value={createForm.environment}
                      onChange={e => setCreateForm(p => ({ ...p, environment: e.target.value }))}>
                      <option value="PROD">PROD</option>
                      <option value="UAT">UAT</option>
                      <option value="DEV">DEV</option>
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Expiry Date *</label>
                    <input className="input" required type="date" value={createForm.expiry_date}
                      onChange={e => setCreateForm(p => ({ ...p, expiry_date: e.target.value }))}
                      min={new Date().toISOString().slice(0, 10)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Grace Days</label>
                    <input className="input" type="number" value={createForm.grace_days}
                      onChange={e => setCreateForm(p => ({ ...p, grace_days: e.target.value }))} />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Max Users (0 = unlimited)</label>
                    <input className="input" type="number" value={createForm.max_users}
                      onChange={e => setCreateForm(p => ({ ...p, max_users: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Max Storage Accounts</label>
                    <input className="input" type="number" value={createForm.max_storage_accounts}
                      onChange={e => setCreateForm(p => ({ ...p, max_storage_accounts: e.target.value }))} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Notes</label>
                  <textarea className="textarea" value={createForm.notes}
                    onChange={e => setCreateForm(p => ({ ...p, notes: e.target.value }))}
                    placeholder="Internal notes…" />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Key size={13} /> {saving ? 'Creating…' : 'Create License'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Renew Modal */}
      {showRenew && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Renew License</h3>
              <button className="btn btn-icon btn-secondary" onClick={() => setShowRenew(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 16 }}>
                Renewing <strong style={{ color: 'var(--text-primary)' }}>{showRenew.license_id}</strong>
              </p>
              <div className="form-group">
                <label className="form-label">New Expiry Date</label>
                <input className="input" type="date" value={newExpiry}
                  onChange={e => setNewExpiry(e.target.value)}
                  min={new Date().toISOString().slice(0, 10)} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowRenew(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleRenew} disabled={!newExpiry || saving}>
                <RefreshCw size={13} /> {saving ? 'Renewing…' : 'Renew'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke Modal */}
      {showRevoke && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Revoke License</h3>
              <button className="btn btn-icon btn-secondary" onClick={() => setShowRevoke(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 10 }}>
                Revoke <strong style={{ color: 'var(--text-primary)' }}>{showRevoke.license_id}</strong>?
                This cannot be undone.
              </p>
              <div style={{
                background: '#fffbeb', border: '1px solid #f59e0b',
                borderRadius: 6, padding: '10px 14px', fontSize: 12, color: '#92400e',
              }}>
                A signed revocation file will download automatically. You must deliver it
                to the client and ask them to replace their LICENSE_KEY.json and reload.
                Until they do, their server continues to run normally.
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowRevoke(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={handleRevoke} disabled={saving}>
                <XCircle size={13} /> {saving ? 'Revoking...' : 'Revoke and Download File'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
