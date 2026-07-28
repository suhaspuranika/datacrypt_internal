import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { featuresApi, licensesApi } from '../services/api';
import { Flag, Check, X, Edit2, Save } from 'lucide-react';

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

const ALL_FEATURES = Object.keys(FEATURE_LABELS);

const TIERS = ['STARTER', 'PROFESSIONAL', 'ENTERPRISE'];

// Default tier presets matching the spec
const DEFAULT_TIER_CONFIG = {
  STARTER: {
    maxUsers: 10,
    features: {
      AZURE_STORAGE: true,
      AZURE_FILE_SHARE: false,
      S3_STORAGE: false,
      GCP_STORAGE: false,
      MASKING: true,
      DELETION: false,
      AUDIT: true,
      AI_CLASSIFICATION: false,
    },
  },
  PROFESSIONAL: {
    maxUsers: 50,
    features: {
      AZURE_STORAGE: true,
      AZURE_FILE_SHARE: true,
      S3_STORAGE: true,
      GCP_STORAGE: false,
      MASKING: true,
      DELETION: true,
      AUDIT: true,
      AI_CLASSIFICATION: false,
    },
  },
  ENTERPRISE: {
    maxUsers: 0, // 0 = unlimited
    features: {
      AZURE_STORAGE: true,
      AZURE_FILE_SHARE: true,
      S3_STORAGE: true,
      GCP_STORAGE: true,
      MASKING: true,
      DELETION: true,
      AUDIT: true,
      AI_CLASSIFICATION: true,
    },
  },
};

export default function FeatureFlags() {
  const { licenses, customers, toggleFeature, updateFeatures, loading, addToast } = useApp();
  const [search, setSearch]         = useState('');
  const [filterCust, setFilterCust] = useState('');
  const [tab, setTab]               = useState('tiers');
  const [applyingTier, setApplyingTier] = useState(null);
  const [tierConfig, setTierConfig] = useState(DEFAULT_TIER_CONFIG);
  const [editing, setEditing]       = useState(false);

  // Only show licenses that have features loaded
  const enriched = licenses
    .filter(l => l.features && l.features.length > 0)
    .map(l => ({
      ...l,
      customerName: customers.find(c => c.id === l.customer_id)?.name || '—',
      customerTier: customers.find(c => c.id === l.customer_id)?.tier || 'STARTER',
    }));

  const filtered = enriched.filter(l => {
    const q = search.toLowerCase();
    const matchSearch = !q || l.license_id?.toLowerCase().includes(q) || l.customerName?.toLowerCase().includes(q);
    const matchCust   = !filterCust || String(l.customer_id) === filterCust;
    return matchSearch && matchCust;
  });

  const handleToggle = async (licId, code, currentVal) => {
    await toggleFeature(licId, code, !currentVal);
  };

  // Apply a tier preset to a specific license
  const applyTierToLicense = async (licId, tier) => {
    setApplyingTier(licId);
    try {
      const preset = tierConfig[tier];
      const features = Object.entries(preset.features).map(([feature_code, enabled]) => ({
        feature_code,
        enabled,
      }));
      await updateFeatures(licId, features);
      await licensesApi.update(licId, { max_users: preset.maxUsers });
      addToast(`Applied ${tier} tier preset (max users: ${preset.maxUsers === 0 ? 'Unlimited' : preset.maxUsers})`, 'success');
    } catch (err) {
      addToast('Failed to apply tier: ' + err.message, 'error');
    } finally {
      setApplyingTier(null);
    }
  };

  // Toggle a feature in a tier config (edit mode)
  const toggleTierFeature = (tier, feature) => {
    setTierConfig(prev => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        features: {
          ...prev[tier].features,
          [feature]: !prev[tier].features[feature],
        },
      },
    }));
  };

  // Update max users for a tier (edit mode)
  const updateTierMaxUsers = (tier, value) => {
    setTierConfig(prev => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        maxUsers: Number(value) || 0,
      },
    }));
  };

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Feature Flag Control</div>
          <div className="page-subtitle">Configure module access per license tier. Apply presets to licenses.</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs" style={{ marginBottom: 20 }}>
        <button className={`tab ${tab === 'tiers' ? 'active' : ''}`} onClick={() => setTab('tiers')}>
          Tier Comparison
        </button>
        <button className={`tab ${tab === 'apply' ? 'active' : ''}`} onClick={() => setTab('apply')}>
          Apply to License
        </button>
        <button className={`tab ${tab === 'matrix' ? 'active' : ''}`} onClick={() => setTab('matrix')}>
          License Matrix
        </button>
      </div>

      {/* ══════════════ TIER COMPARISON TABLE ══════════════ */}
      {tab === 'tiers' && (
        <div className="card" style={{ padding: 0 }}>
          <div style={{
            padding: '16px 20px', borderBottom: '1px solid var(--border)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>Tier Feature Comparison</span>
            <button
              className={`btn btn-sm ${editing ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setEditing(!editing)}
            >
              {editing ? <><Save size={12} /> Done</> : <><Edit2 size={12} /> Edit Tiers</>}
            </button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th style={{ minWidth: 220 }}>Feature</th>
                  {TIERS.map(tier => (
                    <th key={tier} style={{ textAlign: 'center', minWidth: 140 }}>
                      <span className={`badge badge-${tier.toLowerCase()}`}>{tier}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {/* Max Users row */}
                <tr style={{ background: 'var(--bg-hover)' }}>
                  <td style={{ fontWeight: 600, fontSize: 13 }}>Max Users</td>
                  {TIERS.map(tier => (
                    <td key={tier} style={{ textAlign: 'center' }}>
                      {editing ? (
                        <input
                          type="number"
                          className="input"
                          value={tierConfig[tier].maxUsers}
                          onChange={e => updateTierMaxUsers(tier, e.target.value)}
                          style={{ width: 80, padding: '4px 8px', fontSize: 12, textAlign: 'center' }}
                          min={0}
                        />
                      ) : (
                        <span style={{ fontWeight: 600, fontSize: 13 }}>
                          {tierConfig[tier].maxUsers === 0 ? 'Unlimited' : tierConfig[tier].maxUsers}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                {/* Feature rows */}
                {ALL_FEATURES.map(feature => (
                  <tr key={feature}>
                    <td style={{ fontSize: 13 }}>{FEATURE_LABELS[feature]}</td>
                    {TIERS.map(tier => {
                      const enabled = tierConfig[tier].features[feature];
                      return (
                        <td key={tier} style={{ textAlign: 'center' }}>
                          {editing ? (
                            <button
                              onClick={() => toggleTierFeature(tier, feature)}
                              style={{
                                background: 'none', border: 'none', cursor: 'pointer',
                                padding: '4px 8px', borderRadius: 4,
                              }}
                            >
                              {enabled
                                ? <Check size={18} color="var(--green)" strokeWidth={3} />
                                : <X size={18} color="var(--text-muted)" strokeWidth={2} />
                              }
                            </button>
                          ) : (
                            enabled
                              ? <Check size={18} color="var(--green)" strokeWidth={3} />
                              : <X size={18} color="var(--text-muted)" strokeWidth={2} />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════ APPLY TO LICENSE TAB ══════════════ */}
      {tab === 'apply' && (
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', fontWeight: 600, fontSize: 13 }}>
            Apply Tier Preset to License
          </div>
          <div style={{ padding: '12px 20px', fontSize: 12, color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>
            Clicking a tier button will bulk-update the license's features and max users to match that tier's preset.
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>License</th>
                  <th>Customer</th>
                  <th>Current Tier</th>
                  <th>Max Users</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Apply Preset</th>
                </tr>
              </thead>
              <tbody>
                {enriched.length === 0 ? (
                  <tr><td colSpan={6}>
                    <div className="empty-state"><Flag size={28} /><p>No licenses with feature data</p></div>
                  </td></tr>
                ) : enriched.map(l => (
                  <tr key={l.id}>
                    <td><span style={{ fontFamily: 'monospace', fontSize: 11 }}>{l.license_id}</span></td>
                    <td style={{ fontSize: 13 }}>{l.customerName}</td>
                    <td>
                      <span className={`badge badge-${l.customerTier?.toLowerCase()}`}>
                        {l.customerTier}
                      </span>
                    </td>
                    <td style={{ fontSize: 12, fontWeight: 500 }}>
                      {l.max_users === 0 ? 'Unlimited' : l.max_users}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <div className={`dot dot-${l.status.toLowerCase()}`} />
                        <span style={{ fontSize: 11, textTransform: 'capitalize' }}>{l.status.toLowerCase()}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                        {TIERS.map(tier => (
                          <button
                            key={tier}
                            className={`btn btn-sm ${l.customerTier === tier ? 'btn-primary' : 'btn-secondary'}`}
                            disabled={applyingTier === l.id}
                            onClick={() => applyTierToLicense(l.id, tier)}
                            style={{ fontSize: 10, padding: '4px 10px' }}
                          >
                            {applyingTier === l.id ? '…' : tier}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════ LICENSE MATRIX TAB ══════════════ */}
      {tab === 'matrix' && (
        <>
          <div className="filter-row">
            <input className="input" style={{ maxWidth: 280 }} placeholder="Search license or customer…"
              value={search} onChange={e => setSearch(e.target.value)} />
            <select className="select" style={{ width: 200 }} value={filterCust}
              onChange={e => setFilterCust(e.target.value)}>
              <option value="">All Customers</option>
              {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', fontWeight: 600, fontSize: 13 }}>
              License Feature Matrix
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th style={{ minWidth: 180 }}>License</th>
                    <th>Customer</th>
                    <th>Tier</th>
                    <th>Max Users</th>
                    <th>Env</th>
                    <th>Status</th>
                    {Object.entries(FEATURE_LABELS).map(([code, label]) => (
                      <th key={code} style={{ minWidth: 100, fontSize: 10 }}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={6 + Object.keys(FEATURE_LABELS).length}>
                      <div className="empty-state"><Flag size={28} /><p>No licenses with feature data found</p></div>
                    </td></tr>
                  ) : filtered.map(l => {
                    const featureMap = {};
                    (l.features || []).forEach(f => { featureMap[f.feature_code] = f.enabled; });
                    return (
                      <tr key={l.id}>
                        <td>
                          <span style={{ fontFamily: 'monospace', fontSize: 11 }}>{l.license_id}</span>
                        </td>
                        <td style={{ fontSize: 13 }}>{l.customerName}</td>
                        <td>
                          <span className={`badge badge-${l.customerTier?.toLowerCase()}`} style={{ fontSize: 10 }}>
                            {l.customerTier}
                          </span>
                        </td>
                        <td style={{ fontSize: 12, fontWeight: 500 }}>
                          {l.max_users === 0 ? 'Unlimited' : l.max_users}
                        </td>
                        <td><span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{l.environment}</span></td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <div className={`dot dot-${l.status.toLowerCase()}`} />
                            <span style={{ fontSize: 11, textTransform: 'capitalize' }}>{l.status.toLowerCase()}</span>
                          </div>
                        </td>
                        {Object.keys(FEATURE_LABELS).map(code => {
                          const val = featureMap[code] ?? false;
                          return (
                            <td key={code} style={{ textAlign: 'center' }}>
                              <label className="toggle">
                                <input type="checkbox" checked={val}
                                  onChange={() => handleToggle(l.id, code, val)} />
                                <span className="toggle-slider" />
                              </label>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
