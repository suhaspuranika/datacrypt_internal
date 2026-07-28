import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { deploymentsApi } from '../services/api';
import { Container, AlertTriangle } from 'lucide-react';

export default function DockerRegistry() {
  const { deployments, customers, updateDeployment, addToast, loading } = useApp();
  const [saving, setSaving] = useState(null); // deployment id being saved

  const enriched = deployments.map(d => ({
    ...d,
    customerName: customers.find(c => c.id === d.customer_id)?.name || '—',
    customerTier: (customers.find(c => c.id === d.customer_id)?.tier || 'STARTER').toLowerCase(),
  }));

  // group by customer tier
  const tiers = ['enterprise', 'professional', 'starter'];
  const groups = tiers.map(tier => ({
    tier,
    items: enriched.filter(d => d.customerTier === tier),
  }));

  const handleVersionChange = async (dep, newVersion) => {
    setSaving(dep.id);
    try {
      await updateDeployment(dep.id, { version: newVersion });
    } catch (_) {
      addToast('Failed to update version', 'error');
    } finally {
      setSaving(null);
    }
  };

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Docker Registry</div>
          <div className="page-subtitle">View deployment versions reported via heartbeat</div>
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 20 }}>
        <div className="stat-card">
          <div className="stat-label">Total Deployments</div>
          <div className="stat-value" style={{ color: 'var(--accent)' }}>{deployments.length}</div>
          <div className="stat-sub">Registered</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Healthy</div>
          <div className="stat-value" style={{ color: 'var(--green)' }}>
            {deployments.filter(d => d.status === 'HEALTHY').length}
          </div>
          <div className="stat-sub">Status = HEALTHY</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">With Version</div>
          <div className="stat-value" style={{ color: 'var(--text-primary)' }}>
            {deployments.filter(d => d.version).length}
          </div>
          <div className="stat-sub">Reported via heartbeat</div>
        </div>
      </div>

      {groups.map(({ tier, items }) => (
        <div key={tier} className="card" style={{ marginBottom: 16, padding: 0 }}>
          <div style={{
            padding: '14px 20px', borderBottom: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <span className={`badge badge-${tier}`}>{tier}</span>
            <span style={{ fontWeight: 600, fontSize: 13 }}>
              {items.length} deployment{items.length !== 1 ? 's' : ''}
            </span>
          </div>
          {items.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>
              <Container size={24} /><p>No {tier} deployments</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Deployment ID</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Reported Version</th>
                    <th>Environment</th>
                    <th>Server URL</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(d => (
                    <tr key={d.id}>
                      <td>
                        <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{d.deployment_id}</span>
                      </td>
                      <td style={{ fontWeight: 500 }}>{d.customerName}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div className={`dot dot-${(d.status || 'unknown').toLowerCase()}`} />
                          <span style={{ textTransform: 'capitalize', fontSize: 12 }}>
                            {(d.status || 'Unknown').toLowerCase()}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span style={{
                          fontFamily: 'monospace', fontSize: 12,
                          color: d.version ? 'var(--green)' : 'var(--text-muted)',
                        }}>
                          {d.version ? `v${d.version}` : 'Not reported'}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-muted)' }}>
                          {d.environment}
                        </span>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {d.server_url || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}

      {deployments.length === 0 && (
        <div className="card">
          <div className="empty-state">
            <Container size={32} />
            <p>No deployments registered yet. They appear here after heartbeat check-ins.</p>
          </div>
        </div>
      )}
    </div>
  );
}
