import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Plus, Search, Eye, Trash2, Building2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import AddClientModal from '../components/AddClientModal';

export default function Customers() {
  const { clients, deleteCustomer, loading } = useApp();
  const navigate = useNavigate();
  const [search, setSearch]             = useState('');
  const [filterTier, setFilterTier]     = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showAdd, setShowAdd]           = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting]         = useState(false);

  const filtered = clients.filter(c => {
    const q = search.toLowerCase();
    const matchSearch = !q
      || c.orgName?.toLowerCase().includes(q)
      || c.deploymentId?.toLowerCase().includes(q)
      || c.itAdminEmail?.toLowerCase().includes(q);
    const matchTier   = !filterTier   || c.tier === filterTier;
    const matchStatus = !filterStatus || c.status === filterStatus;
    return matchSearch && matchTier && matchStatus;
  });

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteCustomer(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Customer Registry</div>
          <div className="page-subtitle">{clients.length} registered organisations</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
          <Plus size={15} /> Register Client
        </button>
      </div>

      <div className="filter-row">
        <div className="search-bar" style={{ flex: 1, maxWidth: 320 }}>
          <Search size={14} className="search-icon" />
          <input className="input" placeholder="Search by name, deployment ID, email…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="select" style={{ width: 140 }} value={filterTier} onChange={e => setFilterTier(e.target.value)}>
          <option value="">All Tiers</option>
          <option value="starter">Starter</option>
          <option value="professional">Professional</option>
          <option value="enterprise">Enterprise</option>
        </select>
        <select className="select" style={{ width: 140 }} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="grace">Grace Period</option>
          <option value="expired">Expired</option>
          <option value="revoked">Revoked</option>
        </select>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Organisation</th>
                <th>Tier</th>
                <th>Status</th>
                <th>IT Admin</th>
                <th>Contract End</th>
                <th>Last Seen</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7}>
                  <div className="empty-state"><Building2 size={32} /><p>No clients found</p></div>
                </td></tr>
              ) : filtered.map(c => (
                <tr key={c.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{c.orgName}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.country}</div>
                  </td>
                  <td><span className={`badge badge-${c.tier}`}>{c.tier}</span></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div className={`dot dot-${c.status}`} />
                      <span style={{ textTransform: 'capitalize', fontSize: 12 }}>{c.status}</span>
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: 12 }}>{c.itAdminName}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.itAdminEmail}</div>
                  </td>
                  <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{c.contractEnd || '—'}</td>
                  <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {c.lastSeen ? formatDistanceToNow(new Date(c.lastSeen), { addSuffix: true }) : '—'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-sm btn-secondary btn-icon"
                        onClick={() => navigate(`/customers/${c.id}`)} title="View">
                        <Eye size={13} />
                      </button>
                      <button className="btn btn-sm btn-danger btn-icon"
                        onClick={() => setConfirmDelete(c)} title="Deactivate">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && <AddClientModal onClose={() => setShowAdd(false)} />}

      {confirmDelete && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <h3>Deactivate Customer</h3>
              <button className="btn btn-icon btn-secondary" onClick={() => setConfirmDelete(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ color: 'var(--text-secondary)' }}>
                Are you sure you want to deactivate{' '}
                <strong style={{ color: 'var(--text-primary)' }}>{confirmDelete.orgName}</strong>?
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
                <Trash2 size={13} /> {deleting ? 'Deactivating…' : 'Deactivate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
