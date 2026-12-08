import React, { useState } from 'react';
import { useApp, FEATURES } from '../context/AppContext';
import { List, RefreshCw, XCircle, Search, Download, Settings } from 'lucide-react';

export default function Licenses() {
  const { licenses, customers, renewLicense, revokeLicense, updateLicense, downloadLicense, loading } = useApp();
  const [search, setSearch]       = useState('');
  const [showRenew, setShowRenew] = useState(null);
  const [showRevoke, setShowRevoke] = useState(null);
  const [showEdit, setShowEdit]   = useState(null);
  const [newExpiry, setNewExpiry] = useState('');
  const [editForm, setEditForm]   = useState({ max_users: 0, max_storage_accounts: 0, grace_days: 30, notes: '' });
  const [editFeatures, setEditFeatures] = useState([]);
  const [saving, setSaving]       = useState(false);

  const now = Date.now();

  const enriched = licenses.map(l => {
    const cust = customers.find(c => c.id === l.customer_id);
    const daysLeft = Math.ceil((new Date(l.expiry_date) - now) / 86400000);
    return { ...l, customerName: cust?.name || '—', daysLeft };
  });

  const filtered = enriched.filter(l => {
    const q = search.toLowerCase();
    return !q
      || l.license_id?.toLowerCase().includes(q)
      || l.customerName?.toLowerCase().includes(q);
  });

  const handleRenew = async () => {
    if (!newExpiry || !showRenew) return;
    setSaving(true);
    try {
      await renewLicense(showRenew.id, new Date(newExpiry).toISOString());
      setShowRenew(null); setNewExpiry('');
    } catch (_) { /* toast shown */ } finally { setSaving(false); }
  };

  const handleRevoke = async () => {
    if (!showRevoke) return;
    setSaving(true);
    try {
      await revokeLicense(showRevoke.id);
      setShowRevoke(null);
    } catch (_) { /* toast shown */ } finally { setSaving(false); }
  };

  const openEdit = (l) => {
    setShowEdit(l);
    setEditForm({
      max_users: l.max_users ?? 0,
      max_storage_accounts: l.max_storage_accounts ?? 0,
      grace_days: l.grace_days ?? 30,
      notes: l.notes ?? '',
    });
    // Seed feature toggles from the license's currently-enabled flags.
    setEditFeatures((l.features || []).filter(f => f.enabled).map(f => f.feature_code));
  };

  const toggleEditFeature = (code) => {
    setEditFeatures(prev =>
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  const handleUpdate = async () => {
    if (!showEdit) return;
    setSaving(true);
    try {
      await updateLicense(
        showEdit.id,
        {
          max_users: Number(editForm.max_users) || 0,
          max_storage_accounts: Number(editForm.max_storage_accounts) || 0,
          grace_days: Number(editForm.grace_days) || 0,
          notes: editForm.notes,
        },
        editFeatures,
      );
      setShowEdit(null);
    } catch (_) { /* toast shown */ } finally { setSaving(false); }
  };

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Licenses</div>
          <div className="page-subtitle">Download, renew or revoke issued licenses</div>
        </div>
      </div>

      <div className="search-bar" style={{ maxWidth: 320, marginBottom: 16 }}>
        <Search size={14} className="search-icon" />
        <input className="input" placeholder="Search by license ID or customer…"
          value={search} onChange={e => setSearch(e.target.value)} />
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
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6}>
                  <div className="empty-state"><List size={28} /><p>No licenses yet</p></div>
                </td></tr>
              ) : filtered.map(l => (
                <tr key={l.id}>
                  <td><span style={{ fontFamily: 'monospace', fontSize: 12 }}>{l.license_id}</span></td>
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
                    <span style={{ color: l.daysLeft < 0 ? 'var(--red)' : 'var(--text-muted)', marginLeft: 6 }}>
                      ({l.daysLeft < 0 ? `${Math.abs(l.daysLeft)}d ago` : `${l.daysLeft}d`})
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {l.status !== 'REVOKED' && (
                        <>
                          <button className="btn btn-sm btn-secondary" title="Download LICENSE_KEY.json"
                            onClick={() => downloadLicense(l.id, l.license_id)}>
                            <Download size={12} />
                          </button>
                          <button className="btn btn-sm btn-success"
                            onClick={() => { setShowRenew(l); setNewExpiry(l.expiry_date?.slice(0, 10)); }}>
                            <RefreshCw size={12} /> Renew
                          </button>
                          <button className="btn btn-sm btn-primary" onClick={() => openEdit(l)}>
                            <Settings size={12} /> Update
                          </button>
                          <button className="btn btn-sm btn-danger" onClick={() => setShowRevoke(l)}>
                            <XCircle size={12} /> Revoke
                          </button>
                        </>
                      )}
                      {l.status === 'REVOKED' && (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Revoked</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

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
                <label className="form-label">New expiry date</label>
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

      {/* Update Modal */}
      {showEdit && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Update License</h3>
              <button className="btn btn-icon btn-secondary" onClick={() => setShowEdit(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 16 }}>
                Updating <strong style={{ color: 'var(--text-primary)' }}>{showEdit.license_id}</strong>.
                Re-download the LICENSE_KEY.json afterwards and deliver it to the client for changes to take effect.
              </p>
              <div className="form-group">
                <label className="form-label">Max users (0 = unlimited)</label>
                <input className="input" type="number" min={0} value={editForm.max_users}
                  onChange={e => setEditForm(f => ({ ...f, max_users: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Max storage accounts (0 = unlimited)</label>
                <input className="input" type="number" min={0} value={editForm.max_storage_accounts}
                  onChange={e => setEditForm(f => ({ ...f, max_storage_accounts: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Grace days</label>
                <input className="input" type="number" min={0} value={editForm.grace_days}
                  onChange={e => setEditForm(f => ({ ...f, grace_days: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <input className="input" type="text" value={editForm.notes}
                  onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Features</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 4 }}>
                  {FEATURES.map(f => (
                    <label key={f.code} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                      <input type="checkbox"
                        checked={editFeatures.includes(f.code)}
                        onChange={() => toggleEditFeature(f.code)} />
                      {f.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowEdit(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleUpdate} disabled={saving}>
                <Settings size={13} /> {saving ? 'Saving…' : 'Save changes'}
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
                Revoke <strong style={{ color: 'var(--text-primary)' }}>{showRevoke.license_id}</strong>? This cannot be undone.
              </p>
              <div style={{
                background: '#fffbeb', border: '1px solid #f59e0b',
                borderRadius: 6, padding: '10px 14px', fontSize: 12, color: '#92400e',
              }}>
                A signed revocation file downloads automatically. Deliver it to the client and
                ask them to replace their LICENSE_KEY.json and reload. Until then, their server keeps running.
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowRevoke(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={handleRevoke} disabled={saving}>
                <XCircle size={13} /> {saving ? 'Revoking…' : 'Revoke & download'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
