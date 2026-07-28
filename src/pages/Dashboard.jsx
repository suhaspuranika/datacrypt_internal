import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { dashboardApi } from '../services/api';
import { formatDistanceToNow } from 'date-fns';
import { AlertTriangle, Clock, ArrowRight } from 'lucide-react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from 'recharts';

const STATUS_COLORS = {
  ACTIVE:  'var(--green)',
  GRACE:   'var(--amber)',
  EXPIRED: 'var(--red)',
  REVOKED: 'var(--grey)',
};

export default function Dashboard() {
  const { clients, licenses, deployments, loading } = useApp();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    dashboardApi.stats().then(setStats).catch(() => {});
  }, []);

  // ── derived from real data ───────────────────────────────────────────────────
  const licenseStatusCounts = {
    ACTIVE:  licenses.filter(l => l.status === 'ACTIVE').length,
    GRACE:   licenses.filter(l => l.status === 'GRACE').length,
    EXPIRED: licenses.filter(l => l.status === 'EXPIRED').length,
    REVOKED: licenses.filter(l => l.status === 'REVOKED').length,
  };

  const statusData = Object.entries(licenseStatusCounts).map(([name, value]) => ({
    name, value, color: STATUS_COLORS[name],
  }));

  const tierCounts = {
    STARTER:      clients.filter(c => c.tier === 'starter').length,
    PROFESSIONAL: clients.filter(c => c.tier === 'professional').length,
    ENTERPRISE:   clients.filter(c => c.tier === 'enterprise').length,
  };
  const tierData = [
    { name: 'Starter',      value: tierCounts.STARTER,      color: 'var(--blue)' },
    { name: 'Professional', value: tierCounts.PROFESSIONAL, color: 'var(--accent)' },
    { name: 'Enterprise',   value: tierCounts.ENTERPRISE,   color: 'var(--amber)' },
  ];

  const now = Date.now();

  // Deployments offline > 48h
  const staleDeployments = deployments.filter(d => {
    if (!d.last_seen) return false;
    return (now - new Date(d.last_seen)) / 3600000 > 48;
  });

  // Licenses expiring within 30 days
  const expiringLicenses = licenses.filter(l => {
    if (l.status !== 'ACTIVE') return false;
    const days = (new Date(l.expiry_date) - now) / 86400000;
    return days > 0 && days <= 30;
  });

  // Bar chart: deployments by version
  const versionMap = {};
  deployments.forEach(d => {
    if (d.version) versionMap[d.version] = (versionMap[d.version] || 0) + 1;
  });
  const versionBarData = Object.entries(versionMap)
    .map(([version, count]) => ({ name: `v${version}`, count }))
    .sort((a, b) => b.name.localeCompare(a.name))
    .slice(0, 6);

  // Recent customers (last 5 by id desc)
  const recentCustomers = [...clients]
    .sort((a, b) => b.id - a.id)
    .slice(0, 5);

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Dashboard</div>
          <div className="page-subtitle">Overview of all DataCrypta deployments</div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Total Customers</div>
          <div className="stat-value" style={{ color: 'var(--text-primary)' }}>
            {stats?.total_customers ?? clients.length}
          </div>
          <div className="stat-sub">Registered organisations</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Licenses</div>
          <div className="stat-value" style={{ color: 'var(--green)' }}>
            {stats?.active_licenses ?? licenseStatusCounts.ACTIVE}
          </div>
          <div className="stat-sub">Valid licenses</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Grace Period</div>
          <div className="stat-value" style={{ color: 'var(--amber)' }}>
            {stats?.grace_count ?? licenseStatusCounts.GRACE}
          </div>
          <div className="stat-sub">Awaiting renewal</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Expired</div>
          <div className="stat-value" style={{ color: 'var(--red)' }}>
            {stats?.expired_count ?? licenseStatusCounts.EXPIRED}
          </div>
          <div className="stat-sub">No valid license</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Offline Deployments</div>
          <div className="stat-value" style={{ color: 'var(--grey)' }}>
            {stats?.offline_deployments ?? staleDeployments.length}
          </div>
          <div className="stat-sub">No ping in 24h+</div>
        </div>
      </div>

      {/* Alerts */}
      {(staleDeployments.length > 0 || expiringLicenses.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
          {staleDeployments.slice(0, 3).map(d => (
            <div key={d.id} style={{
              background: 'rgba(217,119,6,0.08)', border: '1px solid rgba(217,119,6,0.3)',
              borderRadius: 'var(--radius-sm)', padding: '12px 16px',
              display: 'flex', alignItems: 'center', gap: 10, fontSize: 13,
            }}>
              <AlertTriangle size={16} color="var(--amber)" />
              <span>
                <strong>{d.deployment_id}</strong> has not checked in for over 48 hours.
                Last seen: {d.last_seen ? formatDistanceToNow(new Date(d.last_seen), { addSuffix: true }) : 'never'}
              </span>
              <button className="btn btn-sm btn-secondary" style={{ marginLeft: 'auto' }}
                onClick={() => navigate('/health')}>
                View <ArrowRight size={12} />
              </button>
            </div>
          ))}
          {expiringLicenses.slice(0, 3).map(l => {
            const days = Math.ceil((new Date(l.expiry_date) - now) / 86400000);
            return (
              <div key={l.id} style={{
                background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.3)',
                borderRadius: 'var(--radius-sm)', padding: '12px 16px',
                display: 'flex', alignItems: 'center', gap: 10, fontSize: 13,
              }}>
                <Clock size={16} color="var(--accent)" />
                <span>
                  License <strong>{l.license_id}</strong> expires in <strong>{days} days</strong>
                  {' '}({l.expiry_date?.slice(0, 10)})
                </span>
                <button className="btn btn-sm btn-secondary" style={{ marginLeft: 'auto' }}
                  onClick={() => navigate('/licenses')}>
                  Renew <ArrowRight size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 24 }}>
        <div className="card">
          <div style={{ fontWeight: 600, marginBottom: 16, fontSize: 13 }}>License Status</div>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={statusData} cx="50%" cy="50%" innerRadius={45} outerRadius={70}
                paddingAngle={3} dataKey="value">
                {statusData.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip contentStyle={{
                background: 'var(--bg-card)', border: '1px solid var(--border)',
                borderRadius: 6, fontSize: 12,
              }} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {statusData.map(d => (
              <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: d.color }} />
                <span style={{ color: 'var(--text-secondary)' }}>{d.name} ({d.value})</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div style={{ fontWeight: 600, marginBottom: 16, fontSize: 13 }}>Subscription Tiers</div>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={tierData} cx="50%" cy="50%" innerRadius={45} outerRadius={70}
                paddingAngle={3} dataKey="value">
                {tierData.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip contentStyle={{
                background: 'var(--bg-card)', border: '1px solid var(--border)',
                borderRadius: 6, fontSize: 12,
              }} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {tierData.map(d => (
              <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: d.color }} />
                <span style={{ color: 'var(--text-secondary)' }}>{d.name} ({d.value})</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div style={{ fontWeight: 600, marginBottom: 16, fontSize: 13 }}>Deployments by Version</div>
          {versionBarData.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 12, paddingTop: 40, textAlign: 'center' }}>
              No deployment data yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={versionBarData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                <Tooltip contentStyle={{
                  background: 'var(--bg-card)', border: '1px solid var(--border)',
                  borderRadius: 6, fontSize: 12,
                }} />
                <Bar dataKey="count" fill="var(--accent)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Recent customers */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ fontWeight: 600, fontSize: 13 }}>Recent Customers</div>
          <button className="btn btn-sm btn-secondary" onClick={() => navigate('/customers')}>
            View all <ArrowRight size={12} />
          </button>
        </div>
        {recentCustomers.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', padding: '24px 0' }}>
            No customers yet. <button className="btn btn-sm btn-primary" onClick={() => navigate('/customers')}>Register one</button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Organisation</th>
                  <th>Tier</th>
                  <th>Status</th>
                  <th>Contract End</th>
                  <th>Deployment</th>
                </tr>
              </thead>
              <tbody>
                {recentCustomers.map(c => (
                  <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/customers/${c.id}`)}>
                    <td style={{ fontWeight: 500 }}>{c.orgName}</td>
                    <td><span className={`badge badge-${c.tier}`}>{c.tier}</span></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div className={`dot dot-${c.status}`} />
                        <span style={{ textTransform: 'capitalize' }}>{c.status}</span>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{c.contractEnd || '—'}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-muted)' }}>
                      {c.deploymentId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
