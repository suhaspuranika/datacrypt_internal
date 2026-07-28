import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { formatDistanceToNow } from 'date-fns';
import { Search, Eye, LifeBuoy, AlertTriangle } from 'lucide-react';

const PER_PAGE = 10;

export default function Support() {
  const { clients, loading } = useApp();
  const navigate = useNavigate();
  const [search, setSearch]           = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterTier, setFilterTier]   = useState('');
  const [filterExpiry, setFilterExpiry] = useState('');
  const [page, setPage]               = useState(1);

  const now = Date.now();

  const enriched = clients.map(c => {
    const daysLeft   = c.contractEnd ? Math.ceil((new Date(c.contractEnd) - now) / 86400000) : null;
    const hours      = c.lastSeen ? (now - new Date(c.lastSeen)) / 3600000 : null;
    return { ...c, daysLeft, hours };
  });

  const filtered = enriched.filter(c => {
    const q = search.toLowerCase();
    const matchSearch = !q
      || c.orgName?.toLowerCase().includes(q)
      || c.deploymentId?.toLowerCase().includes(q);
    const matchStatus = !filterStatus || c.status === filterStatus;
    const matchTier   = !filterTier   || c.tier === filterTier;
    const matchExpiry = !filterExpiry
      || (filterExpiry === '7'      && c.daysLeft !== null && c.daysLeft <= 7   && c.daysLeft > 0)
      || (filterExpiry === '30'     && c.daysLeft !== null && c.daysLeft <= 30  && c.daysLeft > 0)
      || (filterExpiry === 'overdue'&& c.daysLeft !== null && c.daysLeft < 0);
    return matchSearch && matchStatus && matchTier && matchExpiry;
  });

  const issues = enriched.filter(c =>
    c.status === 'grace' || c.status === 'expired' ||
    (c.hours !== null && c.hours > 48 && c.status === 'active')
  );

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const paginated  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Support Dashboard</div>
          <div className="page-subtitle">Triage and monitor all customer deployments</div>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'rgba(217,119,6,0.4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontWeight: 600 }}>
            <AlertTriangle size={15} color="var(--amber)" />
            <span>{issues.length} item{issues.length > 1 ? 's' : ''} requiring attention</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {issues.map(c => {
              let msg = '';
              if (c.status === 'grace')   msg = `In grace period — contract ended ${c.contractEnd}`;
              else if (c.status === 'expired') msg = `License expired`;
              else if (c.hours > 48)      msg = `No health ping in ${Math.floor(c.hours)}h`;
              return (
                <div key={c.id} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 12px', background: 'var(--bg-hover)',
                  borderRadius: 'var(--radius-sm)', fontSize: 13,
                }}>
                  <div className={`dot dot-${c.status}`} />
                  <strong>{c.orgName}</strong>
                  <span style={{ color: 'var(--text-secondary)', flex: 1 }}>{msg}</span>
                  <button className="btn btn-sm btn-secondary"
                    onClick={() => navigate(`/customers/${c.id}`)}>
                    <Eye size={12} /> View
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="filter-row">
        <div className="search-bar" style={{ flex: 1, maxWidth: 300 }}>
          <Search size={14} className="search-icon" />
          <input className="input" placeholder="Search by name or deployment…"
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <select className="select" style={{ width: 140 }} value={filterStatus}
          onChange={e => { setFilterStatus(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="grace">Grace Period</option>
          <option value="expired">Expired</option>
          <option value="revoked">Revoked</option>
        </select>
        <select className="select" style={{ width: 140 }} value={filterTier}
          onChange={e => { setFilterTier(e.target.value); setPage(1); }}>
          <option value="">All Tiers</option>
          <option value="starter">Starter</option>
          <option value="professional">Professional</option>
          <option value="enterprise">Enterprise</option>
        </select>
        <select className="select" style={{ width: 160 }} value={filterExpiry}
          onChange={e => { setFilterExpiry(e.target.value); setPage(1); }}>
          <option value="">Any Expiry</option>
          <option value="7">Expiring in 7 days</option>
          <option value="30">Expiring in 30 days</option>
          <option value="overdue">Overdue</option>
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
                <th>Contract End</th>
                <th>Days Left</th>
                <th>Last Seen</th>
                <th>Version</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr><td colSpan={8}>
                  <div className="empty-state"><LifeBuoy size={28} /><p>No clients match filters</p></div>
                </td></tr>
              ) : paginated.map(c => (
                <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/customers/${c.id}`)}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{c.orgName}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{c.deploymentId}</div>
                  </td>
                  <td><span className={`badge badge-${c.tier}`}>{c.tier}</span></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div className={`dot dot-${c.status}`} />
                      <span style={{ textTransform: 'capitalize', fontSize: 12 }}>{c.status}</span>
                    </div>
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{c.contractEnd || '—'}</td>
                  <td>
                    {c.daysLeft !== null ? (
                      <span style={{
                        fontSize: 12, fontWeight: 600,
                        color: c.daysLeft < 0 ? 'var(--red)' : c.daysLeft <= 30 ? 'var(--amber)' : 'var(--text-secondary)',
                      }}>
                        {c.daysLeft < 0 ? `${Math.abs(c.daysLeft)}d overdue` : `${c.daysLeft}d`}
                      </span>
                    ) : '—'}
                  </td>
                  <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {c.lastSeen ? formatDistanceToNow(new Date(c.lastSeen), { addSuffix: true }) : '—'}
                  </td>
                  <td>
                    <span style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)' }}>
                      {c.appVersion ? `v${c.appVersion}` : '—'}
                    </span>
                  </td>
                  <td onClick={e => e.stopPropagation()}>
                    <button className="btn btn-sm btn-secondary btn-icon"
                      onClick={() => navigate(`/customers/${c.id}`)}>
                      <Eye size={12} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '12px 20px', borderTop: '1px solid var(--border)',
            fontSize: 12, color: 'var(--text-secondary)',
          }}>
            <span>Showing {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, filtered.length)} of {filtered.length}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-sm btn-secondary" disabled={page === 1}
                onClick={() => setPage(p => p - 1)}>← Prev</button>
              <button className="btn btn-sm btn-secondary" disabled={page === totalPages}
                onClick={() => setPage(p => p + 1)}>Next →</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
