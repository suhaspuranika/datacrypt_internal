import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { customersApi, licensesApi } from '../services/api';
import { formatDistanceToNow } from 'date-fns';
import {
  ArrowLeft, Key, RefreshCw, XCircle, Download,
  Edit2, Save, X,
} from 'lucide-react';

const FEATURE_LABELS = {
  AZURE_STORAGE:     'Azure Storage Account (Blob)',
  AZURE_FILE_SHARE:  'Azure File Share',
  S3_STORAGE:        'AWS S3',
  GCP_STORAGE:       'GCP Cloud Storage',
  MASKING:           'Permanent Masking',
  DELETION:          'Permanent Deletion',
  AUDIT:             'Audit Logs',
  AI_CLASSIFICATION: 'AI Column Classification',
};

export default function ClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { updateCustomer, renewLicense, revokeLicense, toggleFeature, addToast } = useApp();

  const [customer, setCustomer]   = useState(null);
  const [custLicenses, setCustLicenses] = useState([]);
  const [custDeps, setCustDeps]   = useState([]);
  const [tab, setTab]             = useState('overview');
  const [editing, setEditing]     = useState(false);
  const [editData, setEditData]   = useState({});
  const [saving, setSaving]       = useState(false);
  const [showRenew, setShowRenew] = useState(null);
  const [showRevoke, setShowRevoke] = useState(null);
  const [newExpiry, setNewExpiry] = useState('');
  const [pageLoading, setPageLoading] = useState(true);

  // load customer + licenses + deployments
  useEffect(() => {
    setPageLoading(true);
    Promise.all([
      customersApi.get(id),
      customersApi.licenses(id),
      customersApi.deployments(id),
    ]).then(([cust, lics, deps]) => {
      setCustomer(cust);
      // also load features for each license
      Promise.all(lics.map(l => licensesApi.get(l.id))).then(full => {
        setCustLicenses(full);
      });
      setCustDeps(deps);
    }).catch(() => {
      addToast('Failed to load customer', 'error');
    }).finally(() => setPageLoading(false));
  }, [id]); // eslint-disable-line

  const activeLic = custLicenses.find(l => l.status === 'ACTIVE')
    || custLicenses.find(l => l.status === 'GRACE')
    || custLicenses[0];

  const dep = custDeps[0];

  const startEdit = () => {
    setEditData({
      name: customer.name,
      contact_name: customer.contact_name || '',
      contact_email: customer.contact_email || '',
      phone: customer.phone || '',
      country: customer.country || '',
      tier: customer.tier,
    });
    setEditing(true);
  };

  const saveEdit = async () => {
    setSaving(true);
    try {
      const updated = await updateCustomer(Number(id), editData);
      setCustomer(updated);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleRenew = async () => {
    if (!newExpiry || !showRenew) return;
    setSaving(true);
    try {
      const updated = await renewLicense(showRenew.id, new Date(newExpiry).toISOString());
      setCustLicenses(prev => prev.map(l => l.id === updated.id ? { ...l, ...updated } : l));
      setShowRenew(null); setNewExpiry('');
    } finally { setSaving(false); }
  };

  const handleRevoke = async () => {
    if (!showRevoke) return;
    setSaving(true);
    try {
      const updated = await revokeLicense(showRevoke.id);
      setCustLicenses(prev => prev.map(l => l.id === updated.id ? { ...l, ...updated } : l));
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
        a.download = `LICENSE_KEY.json`;
        a.click();
        URL.revokeObjectURL(a.href);
      })
      .catch(() => addToast('Download failed', 'error'));
  };

  const handleToggleFeature = async (licId, code, currentVal) => {
    const updated = await toggleFeature(licId, code, !currentVal);
    if (updated) {
      setCustLicenses(prev => prev.map(l =>
        l.id === licId
          ? { ...l, features: (l.features || []).map(f => f.feature_code === code ? { ...f, enabled: !currentVal } : f) }
          : l
      ));
    }
  };

  if (pageLoading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  if (!customer) return (
    <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>
      Customer not found.{' '}
      <button className="btn btn-secondary" onClick={() => navigate('/customers')}>Back</button>
    </div>
  );

  const licStatus = (activeLic?.status || 'none').toLowerCase();

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-secondary btn-icon" onClick={() => navigate('/customers')}>
            <ArrowLeft size={15} />
          </button>
          <div>
            <div className="page-title">{customer.name}</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
              <span className={`badge badge-${customer.tier?.toLowerCase()}`}>{customer.tier}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text-secondary)' }}>
                <div className={`dot dot-${licStatus}`} />
                <span style={{ textTransform: 'capitalize' }}>{licStatus}</span>
              </div>
              <span style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-muted)' }}>
                {customer.code}
              </span>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {!editing && <button className="btn btn-secondary" onClick={startEdit}><Edit2 size={13} /> Edit</button>}
          {editing && (
            <>
              <button className="btn btn-secondary" onClick={() => setEditing(false)}><X size={13} /> Cancel</button>
              <button className="btn btn-primary" onClick={saveEdit} disabled={saving}>
                <Save size={13} /> {saving ? 'Saving…' : 'Save'}
              </button>
            </>
          )}
          {activeLic && activeLic.status !== 'REVOKED' && (
            <button className="btn btn-danger" onClick={() => setShowRevoke(activeLic)}>
              <XCircle size={13} /> Revoke
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {['overview', 'licenses', 'features', 'deployment'].map(t => (
          <button key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div className="card">
            <div style={{ fontWeight: 600, marginBottom: 16 }}>Organisation Details</div>
            {editing ? (
              <>
                <div className="form-group">
                  <label className="form-label">Name</label>
                  <input className="input" value={editData.name}
                    onChange={e => setEditData(p => ({ ...p, name: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Country</label>
                  <input className="input" value={editData.country}
                    onChange={e => setEditData(p => ({ ...p, country: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input className="input" value={editData.phone}
                    onChange={e => setEditData(p => ({ ...p, phone: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Tier</label>
                  <select className="select" value={editData.tier}
                    onChange={e => setEditData(p => ({ ...p, tier: e.target.value }))}>
                    <option value="STARTER">Starter</option>
                    <option value="PROFESSIONAL">Professional</option>
                    <option value="ENTERPRISE">Enterprise</option>
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="info-row"><span className="info-key">Code</span><span className="info-val" style={{ fontFamily: 'monospace' }}>{customer.code}</span></div>
                <div className="info-row"><span className="info-key">Industry</span><span className="info-val">{customer.industry}</span></div>
                <div className="info-row"><span className="info-key">Country</span><span className="info-val">{customer.country || '—'}</span></div>
                <div className="info-row"><span className="info-key">Phone</span><span className="info-val">{customer.phone || '—'}</span></div>
                <div className="info-row"><span className="info-key">Tier</span>
                  <span className="info-val">
                    <span className={`badge badge-${customer.tier?.toLowerCase()}`}>{customer.tier}</span>
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="card">
            <div style={{ fontWeight: 600, marginBottom: 16 }}>Contact</div>
            {editing ? (
              <>
                <div className="form-group">
                  <label className="form-label">Contact Name</label>
                  <input className="input" value={editData.contact_name}
                    onChange={e => setEditData(p => ({ ...p, contact_name: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Email</label>
                  <input className="input" type="email" value={editData.contact_email}
                    onChange={e => setEditData(p => ({ ...p, contact_email: e.target.value }))} />
                </div>
              </>
            ) : (
              <>
                <div className="info-row"><span className="info-key">Contact Name</span><span className="info-val">{customer.contact_name || '—'}</span></div>
                <div className="info-row"><span className="info-key">Contact Email</span><span className="info-val">{customer.contact_email || '—'}</span></div>
                <div className="info-row"><span className="info-key">Registered</span>
                  <span className="info-val">{customer.created_at?.slice(0, 10)}</span>
                </div>
              </>
            )}
          </div>

          {activeLic && (
            <div className="card">
              <div style={{ fontWeight: 600, marginBottom: 16 }}>Active License</div>
              <div className="info-row"><span className="info-key">License ID</span>
                <span className="info-val" style={{ fontFamily: 'monospace', fontSize: 12 }}>{activeLic.license_id}</span>
              </div>
              <div className="info-row"><span className="info-key">Status</span>
                <span className="info-val">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <div className={`dot dot-${activeLic.status.toLowerCase()}`} />
                    <span style={{ textTransform: 'capitalize' }}>{activeLic.status.toLowerCase()}</span>
                  </div>
                </span>
              </div>
              <div className="info-row"><span className="info-key">Expiry</span><span className="info-val">{activeLic.expiry_date?.slice(0, 10)}</span></div>
              <div className="info-row"><span className="info-key">Grace Days</span><span className="info-val">{activeLic.grace_days}</span></div>
              <div className="info-row"><span className="info-key">Max Users</span>
                <span className="info-val">{activeLic.max_users === 0 ? 'Unlimited' : activeLic.max_users}</span>
              </div>
              <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
                <button className="btn btn-sm btn-success"
                  onClick={() => { setShowRenew(activeLic); setNewExpiry(activeLic.expiry_date?.slice(0, 10)); }}>
                  <RefreshCw size={12} /> Renew
                </button>
                <button className="btn btn-sm btn-secondary"
                  onClick={() => handleDownload(activeLic.id)}>
                  <Download size={12} /> Download
                </button>
              </div>
            </div>
          )}

          {dep && (
            <div className="card">
              <div style={{ fontWeight: 600, marginBottom: 16 }}>Deployment</div>
              <div className="info-row"><span className="info-key">Deployment ID</span>
                <span className="info-val" style={{ fontFamily: 'monospace', fontSize: 12 }}>{dep.deployment_id}</span>
              </div>
              <div className="info-row"><span className="info-key">Status</span>
                <span className="info-val" style={{ textTransform: 'capitalize' }}>{dep.status?.toLowerCase()}</span>
              </div>
              <div className="info-row"><span className="info-key">Version</span>
                <span className="info-val" style={{ fontFamily: 'monospace' }}>{dep.version ? `v${dep.version}` : '—'}</span>
              </div>
              <div className="info-row"><span className="info-key">Last Seen</span>
                <span className="info-val">{dep.last_seen ? formatDistanceToNow(new Date(dep.last_seen), { addSuffix: true }) : '—'}</span>
              </div>
              <div className="info-row"><span className="info-key">Environment</span>
                <span className="info-val">{dep.environment}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Licenses */}
      {tab === 'licenses' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {custLicenses.length === 0 ? (
            <div className="card">
              <div className="empty-state"><Key size={28} /><p>No licenses for this customer</p></div>
            </div>
          ) : custLicenses.map(l => (
            <div key={l.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontFamily: 'monospace', fontWeight: 600 }}>{l.license_id}</div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 6, alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                      <div className={`dot dot-${l.status.toLowerCase()}`} />
                      <span style={{ textTransform: 'capitalize' }}>{l.status.toLowerCase()}</span>
                    </div>
                    <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{l.environment}</span>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Expires: {l.expiry_date?.slice(0, 10)}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {l.status !== 'REVOKED' && (
                    <button className="btn btn-sm btn-success"
                      onClick={() => { setShowRenew(l); setNewExpiry(l.expiry_date?.slice(0, 10)); }}>
                      <RefreshCw size={12} /> Renew
                    </button>
                  )}
                  <button className="btn btn-sm btn-secondary" onClick={() => handleDownload(l.id)}>
                    <Download size={12} /> Download
                  </button>
                  {l.status !== 'REVOKED' && (
                    <button className="btn btn-sm btn-danger" onClick={() => setShowRevoke(l)}>
                      <XCircle size={12} /> Revoke
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Features */}
      {tab === 'features' && activeLic && (
        <div className="card">
          <div style={{ fontWeight: 600, marginBottom: 4 }}>Feature Flags</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 20 }}>
            For license: <span style={{ fontFamily: 'monospace' }}>{activeLic.license_id}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {(activeLic.features || []).map(f => (
              <div key={f.feature_code} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '14px 0', borderBottom: '1px solid var(--border)',
              }}>
                <div>
                  <div style={{ fontWeight: 500, fontSize: 13 }}>
                    {FEATURE_LABELS[f.feature_code] || f.feature_code}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    {f.feature_code}
                  </div>
                </div>
                <label className="toggle">
                  <input type="checkbox" checked={f.enabled}
                    onChange={() => handleToggleFeature(activeLic.id, f.feature_code, f.enabled)} />
                  <span className="toggle-slider" />
                </label>
              </div>
            ))}
          </div>
        </div>
      )}
      {tab === 'features' && !activeLic && (
        <div className="card">
          <div className="empty-state"><Key size={28} /><p>No active license to configure features</p></div>
        </div>
      )}

      {/* Deployment */}
      {tab === 'deployment' && (
        <div>
          {custDeps.length === 0 ? (
            <div className="card">
              <div className="empty-state"><p>No deployments registered for this customer.</p></div>
            </div>
          ) : custDeps.map(d => (
            <div key={d.id} className="card" style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 600, marginBottom: 16, fontFamily: 'monospace' }}>{d.deployment_id}</div>
              <div className="info-row"><span className="info-key">Environment</span><span className="info-val">{d.environment}</span></div>
              <div className="info-row"><span className="info-key">Status</span>
                <span className="info-val" style={{ textTransform: 'capitalize' }}>{d.status?.toLowerCase()}</span>
              </div>
              <div className="info-row"><span className="info-key">Version</span>
                <span className="info-val" style={{ fontFamily: 'monospace' }}>{d.version ? `v${d.version}` : '—'}</span>
              </div>
              <div className="info-row"><span className="info-key">Last Seen</span>
                <span className="info-val">{d.last_seen ? formatDistanceToNow(new Date(d.last_seen), { addSuffix: true }) : '—'}</span>
              </div>
              <div className="info-row"><span className="info-key">Server URL</span>
                <span className="info-val">{d.server_url || '—'}</span>
              </div>
              {d.notes && (
                <div style={{ marginTop: 10, padding: 10, background: 'var(--bg-hover)', borderRadius: 'var(--radius-sm)', fontSize: 12, color: 'var(--text-secondary)' }}>
                  {d.notes}
                </div>
              )}
            </div>
          ))}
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
              <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                Revoke <strong style={{ color: 'var(--text-primary)' }}>{showRevoke.license_id}</strong>? This cannot be undone.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowRevoke(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={handleRevoke} disabled={saving}>
                <XCircle size={13} /> {saving ? 'Revoking…' : 'Revoke'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
