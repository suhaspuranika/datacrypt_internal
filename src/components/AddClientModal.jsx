import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { X, Plus } from 'lucide-react';

const DEFAULT = {
  name: '', code: '', industry: 'OTHER',
  country: '', contact_email: '', contact_name: '', phone: '',
  tier: 'PROFESSIONAL',
};

export default function AddClientModal({ onClose }) {
  const { addCustomer } = useApp();
  const [form, setForm]     = useState(DEFAULT);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await addCustomer({ ...form, code: form.code.toUpperCase() });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal" style={{ maxWidth: 560 }}>
        <div className="modal-header">
          <h3>Register New Customer</h3>
          <button className="btn btn-icon btn-secondary" onClick={onClose}><X size={14} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div style={{
                background: 'var(--red-light)', border: '1px solid rgba(220,38,38,0.3)',
                borderRadius: 'var(--radius-sm)', padding: '10px 12px',
                color: 'var(--red)', fontSize: 13, marginBottom: 16,
              }}>{error}</div>
            )}

            <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>Organisation</div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Organisation Name *</label>
                <input className="input" required value={form.name}
                  onChange={e => set('name', e.target.value)} placeholder="ICICI Bank" />
              </div>
              <div className="form-group">
                <label className="form-label">Code * (unique, e.g. ICICI)</label>
                <input className="input" required value={form.code}
                  onChange={e => set('code', e.target.value.toUpperCase())}
                  placeholder="ICICI" maxLength={20} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Industry</label>
                <select className="select" value={form.industry} onChange={e => set('industry', e.target.value)}>
                  <option value="BANKING">Banking</option>
                  <option value="INSURANCE">Insurance</option>
                  <option value="HEALTHCARE">Healthcare</option>
                  <option value="GOVERNMENT">Government</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Tier *</label>
                <select className="select" value={form.tier} onChange={e => set('tier', e.target.value)}>
                  <option value="STARTER">Starter</option>
                  <option value="PROFESSIONAL">Professional</option>
                  <option value="ENTERPRISE">Enterprise</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Country</label>
                <input className="input" value={form.country}
                  onChange={e => set('country', e.target.value)} placeholder="India" />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="input" value={form.phone}
                  onChange={e => set('phone', e.target.value)} placeholder="+91 22 0000" />
              </div>
            </div>

            <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: '16px 0 12px' }}>Contact</div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Contact Name</label>
                <input className="input" value={form.contact_name}
                  onChange={e => set('contact_name', e.target.value)} placeholder="Raj Sharma" />
              </div>
              <div className="form-group">
                <label className="form-label">Contact Email</label>
                <input className="input" type="email" value={form.contact_email}
                  onChange={e => set('contact_email', e.target.value)} placeholder="raj@icici.com" />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={13} /> {saving ? 'Registering…' : 'Register Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
