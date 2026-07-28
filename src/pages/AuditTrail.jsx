import React, { useState, useEffect } from 'react';
import { auditApi } from '../services/api';
import { format, formatDistanceToNow } from 'date-fns';
import { ScrollText, Search } from 'lucide-react';

const ACTION_META = {
  LICENSE_CREATED:       { label: 'License Created',       color: 'var(--green)' },
  LICENSE_RENEWED:       { label: 'License Renewed',       color: 'var(--green)' },
  LICENSE_REVOKED:       { label: 'License Revoked',       color: 'var(--red)' },
  FEATURE_CHANGED:       { label: 'Feature Changed',       color: 'var(--amber)' },
  LICENSE_DOWNLOADED:    { label: 'License Downloaded',    color: 'var(--accent)' },
  HEARTBEAT_RECEIVED:    { label: 'Heartbeat Received',    color: 'var(--blue)' },
  STATUS_CHANGED:        { label: 'Status Changed',        color: 'var(--amber)' },
  DEPLOYMENT_REGISTERED: { label: 'Deployment Registered', color: 'var(--accent)' },
  CUSTOMER_CREATED:      { label: 'Customer Created',      color: 'var(--accent)' },
  CUSTOMER_UPDATED:      { label: 'Customer Updated',      color: 'var(--blue)' },
};

const PER_PAGE = 20;

export default function AuditTrail() {
  const [logs, setLogs]             = useState([]);
  const [total, setTotal]           = useState(0);
  const [page, setPage]             = useState(1);
  const [search, setSearch]         = useState('');
  const [filterAction, setFilterAction] = useState('');
  const [loading, setLoading]       = useState(true);

  const load = async (p = 1) => {
    setLoading(true);
    try {
      const res = await auditApi.list({
        page: p,
        page_size: PER_PAGE,
        action: filterAction || undefined,
      });
      setLogs(res.items || []);
      setTotal(res.total || 0);
      setPage(p);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(1); }, [filterAction]); // eslint-disable-line

  const filtered = search
    ? logs.filter(e => {
        const q = search.toLowerCase();
        return (
          e.performed_by?.toLowerCase().includes(q) ||
          e.action?.toLowerCase().includes(q) ||
          e.details?.toLowerCase().includes(q)
        );
      })
    : logs;

  const totalPages = Math.ceil(total / PER_PAGE);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Audit Trail</div>
          <div className="page-subtitle">
            Immutable log of all license and configuration changes · {total} entries
          </div>
        </div>
      </div>

      <div style={{
        background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.3)',
        borderRadius: 'var(--radius-sm)', padding: '10px 14px',
        fontSize: 12, color: 'var(--text-secondary)', marginBottom: 20,
      }}>
        🔒 Audit records are immutable and cannot be deleted or modified.
      </div>

      <div className="filter-row">
        <div className="search-bar" style={{ flex: 1, maxWidth: 320 }}>
          <Search size={14} className="search-icon" />
          <input className="input" placeholder="Search by user, action, or detail…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="select" style={{ width: 220 }} value={filterAction}
          onChange={e => { setFilterAction(e.target.value); }}>
          <option value="">All Actions</option>
          {Object.entries(ACTION_META).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ padding: '0 20px' }}>
          {loading ? (
            <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-muted)' }}>Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="empty-state"><ScrollText size={28} /><p>No audit entries found</p></div>
          ) : filtered.map(entry => {
            const meta = ACTION_META[entry.action] || { label: entry.action, color: 'var(--text-muted)' };
            let details = null;
            try { details = entry.details ? JSON.parse(entry.details) : null; } catch (_) { details = entry.details; }
            return (
              <div key={entry.id} className="audit-entry">
                <div className="audit-time">
                  <div>{format(new Date(entry.performed_at), 'dd MMM yyyy')}</div>
                  <div>{format(new Date(entry.performed_at), 'HH:mm:ss')}</div>
                  <div style={{ marginTop: 2, fontSize: 10 }}>
                    {formatDistanceToNow(new Date(entry.performed_at), { addSuffix: true })}
                  </div>
                </div>
                <div className="audit-content">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="audit-actor">{entry.performed_by}</span>
                    <span style={{
                      fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 10,
                      background: `${meta.color}20`, color: meta.color,
                      textTransform: 'uppercase', letterSpacing: '0.4px',
                    }}>
                      {meta.label}
                    </span>
                    {entry.license_id && (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        license #{entry.license_id}
                      </span>
                    )}
                  </div>
                  {details && (
                    <div style={{
                      marginTop: 6, fontSize: 11, fontFamily: 'monospace',
                      background: 'var(--bg-hover)', padding: '4px 8px',
                      borderRadius: 4, color: 'var(--text-secondary)',
                      wordBreak: 'break-all',
                    }}>
                      {typeof details === 'string' ? details : JSON.stringify(details)}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {totalPages > 1 && (
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '12px 20px', borderTop: '1px solid var(--border)',
            fontSize: 12, color: 'var(--text-secondary)',
          }}>
            <span>Page {page} of {totalPages} ({total} total)</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-sm btn-secondary" disabled={page === 1}
                onClick={() => load(page - 1)}>← Prev</button>
              <button className="btn btn-sm btn-secondary" disabled={page === totalPages}
                onClick={() => load(page + 1)}>Next →</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
