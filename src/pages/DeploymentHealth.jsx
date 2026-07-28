import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatDistanceToNow } from 'date-fns';
import { Activity, AlertTriangle, Search } from 'lucide-react';

function HealthBadge({ lastSeen, status }) {
  if (!lastSeen) return <span className="badge badge-revoked">Never</span>;
  const hours = (Date.now() - new Date(lastSeen)) / 3600000;
  if (status === 'OFFLINE' || status === 'EXPIRED') return <span className="badge badge-expired">Offline</span>;
  if (hours <= 24)  return <span className="badge badge-active">Healthy</span>;
  if (hours <= 48)  return <span className="badge badge-grace">Stale</span>;
  return <span className="badge badge-expired">Offline</span>;
}

export default function DeploymentHealth() {
  const { deployments, customers, loading } = useApp();
  const [search, setSearch]             = useState('');
  const [filterHealth, setFilterHealth] = useState('');

  const now = Date.now();

  const enriched = deployments.map(d => {
    const cust   = customers.find(c => c.id === d.customer_id);
    const hours  = d.last_seen ? (now - new Date(d.last_seen)) / 3600000 : null;
    const health = !d.last_seen ? 'never'
      : hours <= 24 ? 'healthy'
      : hours <= 48 ? 'stale'
      : 'offline';
    return { ...d, customerName: cust?.name || '—', hours, health };
  });

  const filtered = enriched.filter(d => {
    const q = search.toLowerCase();
    const matchSearch = !q
      || d.deployment_id?.toLowerCase().includes(q)
      || d.customerName?.toLowerCase().includes(q);
    const matchHealth = !filterHealth || d.health === filterHealth;
    return matchSearch && matchHealth;
  });

  const counts = {
    healthy: enriched.filter(d => d.health === 'healthy').length,
    stale:   enriched.filter(d => d.health === 'stale').length,
    offline: enriched.filter(d => d.health === 'offline').length,
  };

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Deployment Health</div>
          <div className="page-subtitle">Monitor deployment heartbeat and version status</div>
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 20 }}>
        <div className="stat-card">
          <div className="stat-label">Healthy</div>
          <div className="stat-value" style={{ color: 'var(--green)' }}>{counts.healthy}</div>
          <div className="stat-sub">Checked in &lt;24h</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Stale</div>
          <div className="stat-value" style={{ color: 'var(--amber)' }}>{counts.stale}</div>
          <div className="stat-sub">24–48h since last ping</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Offline</div>
          <div className="stat-value" style={{ color: 'var(--red)' }}>{counts.offline}</div>
          <div className="stat-sub">No ping in 48h+</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total</div>
          <div className="stat-value" style={{ color: 'var(--accent)' }}>{deployments.length}</div>
          <div className="stat-sub">Registered deployments</div>
        </div>
      </div>

      {counts.offline > 0 && (
        <div style={{
          background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.3)',
          borderRadius: 'var(--radius-sm)', padding: '12px 16px',
          display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, marginBottom: 20,
        }}>
          <AlertTriangle size={15} color="var(--red)" />
          <span><strong>{counts.offline}</strong> deployment{counts.offline > 1 ? 's' : ''} offline for 48h+</span>
        </div>
      )}

      <div className="filter-row">
        <div className="search-bar" style={{ flex: 1, maxWidth: 300 }}>
          <Search size={14} className="search-icon" />
          <input className="input" placeholder="Search deployments…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="select" style={{ width: 160 }} value={filterHealth}
          onChange={e => setFilterHealth(e.target.value)}>
          <option value="">All Health</option>
          <option value="healthy">Healthy</option>
          <option value="stale">Stale</option>
          <option value="offline">Offline</option>
          <option value="never">Never Seen</option>
        </select>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Deployment ID</th>
                <th>Customer</th>
                <th>Env</th>
                <th>Status</th>
                <th>Health</th>
                <th>Last Seen</th>
                <th>Version</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7}>
                  <div className="empty-state"><Activity size={28} /><p>No deployments found</p></div>
                </td></tr>
              ) : filtered.map(d => (
                <tr key={d.id}>
                  <td>
                    <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{d.deployment_id}</span>
                  </td>
                  <td style={{ fontWeight: 500 }}>{d.customerName}</td>
                  <td><span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{d.environment}</span></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div className={`dot dot-${(d.status || 'unknown').toLowerCase()}`} />
                      <span style={{ textTransform: 'capitalize', fontSize: 12 }}>
                        {(d.status || 'Unknown').toLowerCase()}
                      </span>
                    </div>
                  </td>
                  <td><HealthBadge lastSeen={d.last_seen} status={d.status} /></td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {d.last_seen ? formatDistanceToNow(new Date(d.last_seen), { addSuffix: true }) : '—'}
                  </td>
                  <td>
                    <span style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-secondary)' }}>
                      {d.version ? `v${d.version}` : '—'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
