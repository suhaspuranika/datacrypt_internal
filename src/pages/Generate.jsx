import React, { useState, useMemo } from 'react';
import { useApp, FEATURES } from '../context/AppContext';
import { FilePlus2, Download, Plus, CheckCircle2 } from 'lucide-react';

const ENVIRONMENTS = ['PROD', 'UAT', 'DEV'];
const ALL_FEATURE_CODES = FEATURES.map(f => f.code);

// default expiry = 1 year from today, formatted YYYY-MM-DD
function oneYearFromNow() {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

export default function Generate() {
  const { customers, addCustomer, addLicense, downloadLicense, loading } = useApp();

  const [form, setForm] = useState({
    customer_id: '',
    environment: 'PROD',
    expiry_date: oneYearFromNow(),
    grace_days: 30,
    max_users: 0,
    max_storage_accounts: 0,
    notes: '',
  });

  // All features selected by default
  const [features, setFeatures] = useState(() => ALL_FEATURE_CODES);

  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', code: '' });
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null); // the created license

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const toggleFeature = (code) =>
    setFeatures(prev => prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]);

  const allSelected = features.length === ALL_FEATURE_CODES.length;
  const toggleAll = () => setFeatures(allSelected ? [] : ALL_FEATURE_CODES);

  const selectedCustomer = useMemo(
    () => customers.find(c => String(c.id) === String(form.customer_id)),
    [customers, form.customer_id]
  );

  const handleAddCustomer = async (e) => {
    e.preventDefault();
    if (!newCustomer.name.trim() || !newCustomer.code.trim()) return;
    setSaving(true);
    try {
      const created = await addCustomer({
        name: newCustomer.name.trim(),
        code: newCustomer.code.trim().toUpperCase(),
      });
      set('customer_id', created.id);
      setShowNewCustomer(false);
      setNewCustomer({ name: '', code: '' });
    } catch (_) {
      /* toast already shown */
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!form.customer_id || !form.expiry_date) return;
    setSaving(true);
    setResult(null);
    try {
      const lic = await addLicense({
        customer_id: Number(form.customer_id),
        environment: form.environment,
        expiry_date: new Date(form.expiry_date).toISOString(),
        grace_days: Number(form.grace_days),
        max_users: Number(form.max_users),
        max_storage_accounts: Number(form.max_storage_accounts),
        notes: form.notes || null,
      }, features);
      setResult(lic);
      // auto-download the signed key
      await downloadLicense(lic.id, lic.license_id);
    } catch (_) {
      /* toast already shown */
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setResult(null);
    setForm({
      customer_id: '', environment: 'PROD', expiry_date: oneYearFromNow(),
      grace_days: 30, max_users: 0, max_storage_accounts: 0, notes: '',
    });
    setFeatures(ALL_FEATURE_CODES);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Generate License</div>
          <div className="page-subtitle">Create and download a signed LICENSE_KEY.json</div>
        </div>
      </div>

      {/* ── Success panel ─────────────────────────────────────────────── */}
      {result && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'var(--green)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <CheckCircle2 size={20} color="var(--green)" />
            <strong style={{ fontSize: 15 }}>License generated</strong>
          </div>
          <div className="info-row">
            <span className="info-key">License ID</span>
            <span className="info-val" style={{ fontFamily: 'monospace' }}>{result.license_id}</span>
          </div>
          <div className="info-row">
            <span className="info-key">Customer</span>
            <span className="info-val">{selectedCustomer?.name || '—'}</span>
          </div>
          <div className="info-row">
            <span className="info-key">Environment</span>
            <span className="info-val">{result.environment}</span>
          </div>
          <div className="info-row">
            <span className="info-key">Expires</span>
            <span className="info-val">{result.expiry_date?.slice(0, 10)}</span>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button className="btn btn-primary" onClick={() => downloadLicense(result.id, result.license_id)}>
              <Download size={14} /> Download again
            </button>
            <button className="btn btn-secondary" onClick={resetForm}>
              <Plus size={14} /> Generate another
            </button>
          </div>
        </div>
      )}

      {/* ── Form ──────────────────────────────────────────────────────── */}
      {!result && (
        <form className="card" onSubmit={handleGenerate}>
          {/* Customer */}
          <div className="form-group">
            <label className="form-label">Customer</label>
            {!showNewCustomer ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <select
                  className="select"
                  required
                  value={form.customer_id}
                  onChange={e => set('customer_id', e.target.value)}
                  disabled={loading}
                >
                  <option value="">{loading ? 'Loading…' : 'Select customer…'}</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                  ))}
                </select>
                <button type="button" className="btn btn-secondary" style={{ whiteSpace: 'nowrap' }}
                  onClick={() => setShowNewCustomer(true)}>
                  <Plus size={14} /> New
                </button>
              </div>
            ) : (
              <div style={{
                border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
                padding: 14, background: 'var(--bg-hover)',
              }}>
                <div className="form-row">
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label">Name</label>
                    <input className="input" value={newCustomer.name}
                      onChange={e => setNewCustomer(p => ({ ...p, name: e.target.value }))}
                      placeholder="Acme Corp" />
                  </div>
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label">Code</label>
                    <input className="input" value={newCustomer.code}
                      onChange={e => setNewCustomer(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                      placeholder="ACME" />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-primary btn-sm"
                    onClick={handleAddCustomer}
                    disabled={saving || !newCustomer.name.trim() || !newCustomer.code.trim()}>
                    {saving ? 'Adding…' : 'Add customer'}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm"
                    onClick={() => { setShowNewCustomer(false); setNewCustomer({ name: '', code: '' }); }}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Environment</label>
              <select className="select" value={form.environment}
                onChange={e => set('environment', e.target.value)}>
                {ENVIRONMENTS.map(env => <option key={env} value={env}>{env}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Expiry date</label>
              <input className="input" type="date" required value={form.expiry_date}
                onChange={e => set('expiry_date', e.target.value)}
                min={new Date().toISOString().slice(0, 10)} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Grace days</label>
              <input className="input" type="number" min="0" value={form.grace_days}
                onChange={e => set('grace_days', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Max users (0 = unlimited)</label>
              <input className="input" type="number" min="0" value={form.max_users}
                onChange={e => set('max_users', e.target.value)} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Max storage accounts (0 = unlimited)</label>
            <input className="input" type="number" min="0" value={form.max_storage_accounts}
              onChange={e => set('max_storage_accounts', e.target.value)} />
          </div>

          {/* Features */}
          <div className="form-group">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <label className="form-label" style={{ margin: 0 }}>Features</label>
              <button type="button" className="btn btn-secondary btn-sm" onClick={toggleAll}>
                {allSelected ? 'Clear all' : 'Select all'}
              </button>
            </div>
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: 8, border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
              padding: 12, background: 'var(--bg-hover)',
            }}>
              {FEATURES.map(f => {
                const checked = features.includes(f.code);
                return (
                  <label key={f.code} style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    fontSize: 13, cursor: 'pointer', color: 'var(--text-primary)',
                  }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFeature(f.code)}
                      style={{ accentColor: 'var(--accent)', width: 15, height: 15 }}
                    />
                    {f.label}
                  </label>
                );
              })}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
              {features.length} of {FEATURES.length} features enabled
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 20 }}>
            <label className="form-label">Notes (optional)</label>
            <textarea className="textarea" value={form.notes}
              onChange={e => set('notes', e.target.value)}
              placeholder="Internal notes…" style={{ minHeight: 60 }} />
          </div>

          <button type="submit" className="btn btn-primary"
            disabled={saving || !form.customer_id || !form.expiry_date}>
            <FilePlus2 size={15} /> {saving ? 'Generating…' : 'Generate & download'}
          </button>
        </form>
      )}
    </div>
  );
}
