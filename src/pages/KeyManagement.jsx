import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck, Key, RefreshCw, Download, Copy,
  CheckCircle, XCircle, AlertTriangle, Info,
} from 'lucide-react';
import { keysApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

/* ── status badge ── */
function Badge({ ok, label }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
      background: ok ? 'var(--green-light, #d1fae5)' : 'var(--red-light, #fee2e2)',
      color: ok ? '#065f46' : '#991b1b',
    }}>
      {ok ? <CheckCircle size={12} /> : <XCircle size={12} />}
      {label}
    </span>
  );
}

/* ── warning box ── */
function WarningBox({ children }) {
  return (
    <div style={{
      background: '#fffbeb', border: '1px solid #f59e0b',
      borderRadius: 8, padding: '12px 16px',
      display: 'flex', gap: 10, alignItems: 'flex-start',
      fontSize: 13, color: '#92400e',
    }}>
      <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
      <span>{children}</span>
    </div>
  );
}

/* ── info box ── */
function InfoBox({ children }) {
  return (
    <div style={{
      background: '#eff6ff', border: '1px solid #93c5fd',
      borderRadius: 8, padding: '12px 16px',
      display: 'flex', gap: 10, alignItems: 'flex-start',
      fontSize: 13, color: '#1e3a8a',
    }}>
      <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
      <span>{children}</span>
    </div>
  );
}

/* ── main page ── */
export default function KeyManagement() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'superadmin';

  const [keyStatus, setKeyStatus]           = useState(null);
  const [loading, setLoading]               = useState(true);
  const [generating, setGenerating]         = useState(false);
  const [generateResult, setGenerateResult] = useState(null);
  const [copied, setCopied]                 = useState(false);
  const [confirmOpen, setConfirmOpen]       = useState(false);
  const [confirmText, setConfirmText]       = useState('');
  const [error, setError]                   = useState(null);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await keysApi.status();
      setKeyStatus(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  const handleCopy = async (pem) => {
    await navigator.clipboard.writeText(pem);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPem = () => {
    const token = localStorage.getItem('dc_token');
    const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
    fetch(`${BASE_URL}/keys/public-key`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.blob())
      .then(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'dataprowess_public.pem';
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  const handleGenerate = async () => {
    if (confirmText !== 'CONFIRM') return;
    setGenerating(true);
    setError(null);
    setGenerateResult(null);
    try {
      const result = await keysApi.generate();
      setGenerateResult(result);
      await fetchStatus();
    } catch (e) {
      setError(e.message);
    } finally {
      setGenerating(false);
      setConfirmOpen(false);
      setConfirmText('');
    }
  };

  const publicPem = generateResult?.public_key_pem ?? keyStatus?.public_key_pem ?? '';

  return (
    <div style={{ maxWidth: 820, margin: '0 auto' }}>

      {/* page header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 10,
          background: 'var(--accent-light)', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
        }}>
          <ShieldCheck size={20} color="var(--accent)" />
        </div>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Key Management</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
            RSA-2048 key pair used to sign and verify DataCrypta license files
          </p>
        </div>
      </div>

      {error && (
        <div style={{
          background: '#fee2e2', border: '1px solid #f87171',
          borderRadius: 8, padding: '12px 16px', marginBottom: 16,
          fontSize: 13, color: '#991b1b',
        }}>
          Error: {error}
        </div>
      )}

      {/* ── Key pair status ── */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>Key Pair Status</h2>
          <button
            className="btn btn-secondary"
            onClick={fetchStatus}
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}
          >
            <RefreshCw size={13} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            Refresh
          </button>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading...</p>
        ) : keyStatus ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 12 }}>
              <Badge ok={keyStatus.private_key_exists} label="Private Key" />
              <Badge ok={keyStatus.public_key_exists}  label="Public Key" />
              <Badge ok={keyStatus.keys_ready}          label={keyStatus.keys_ready ? 'Ready to sign' : 'Not ready'} />
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              <span>Private: <code>{keyStatus.private_key_path}</code></span>
              {'  ·  '}
              <span>Public: <code>{keyStatus.public_key_path}</code></span>
            </div>
          </div>
        ) : null}
      </div>

      {/* ── Private key ── */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 15, fontWeight: 600, margin: '0 0 10px' }}>Private Key</h2>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <p style={{ margin: '0 0 6px' }}>
            Stored on this server at{' '}
            <code style={{
              background: '#f1f5f9', padding: '2px 6px',
              borderRadius: 4, fontSize: 12,
            }}>
              {keyStatus?.private_key_path || 'keys/private.pem'}
            </code>.
          </p>
          <p style={{ margin: 0, color: '#6b7280' }}>
            The private key is never returned by any API endpoint and is not accessible
            through this interface. To inspect it directly, access the server via SSH.
            Ensure this file is included in your encrypted server backup — if the server
            is lost without a backup, you must regenerate the key pair and re-issue all
            client licenses.
          </p>
        </div>
      </div>

      {/* ── Public key ── */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>
            <Key size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            Public Key
          </h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-secondary"
              onClick={() => handleCopy(publicPem)}
              disabled={!publicPem}
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}
            >
              <Copy size={13} />
              {copied ? 'Copied' : 'Copy PEM'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={handleDownloadPem}
              disabled={!keyStatus?.public_key_exists}
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}
            >
              <Download size={13} />
              Download .pem
            </button>
          </div>
        </div>

        <InfoBox>
          Paste this value into the client's <code>DATAPROWESS_PUBLIC_KEY_PEM</code> environment
          variable, or place the downloaded file as <code>dataprowess_public.pem</code> inside
          the DataCrypta Docker image.
        </InfoBox>

        {publicPem ? (
          <pre style={{
            marginTop: 12,
            background: '#f8fafc', border: '1px solid var(--border)',
            borderRadius: 6, padding: '12px 14px',
            fontSize: 11, fontFamily: 'monospace',
            overflowX: 'auto', whiteSpace: 'pre-wrap',
            wordBreak: 'break-all', maxHeight: 220, overflowY: 'auto',
            color: '#374151',
          }}>
            {publicPem}
          </pre>
        ) : (
          <p style={{ marginTop: 12, fontSize: 13, color: 'var(--text-muted)' }}>
            No public key found. Generate the key pair first.
          </p>
        )}
      </div>

      {/* ── Generate / Rotate (SUPERADMIN only) ── */}
      {isSuperAdmin && (
        <div className="card" style={{ border: '1px solid #f87171' }}>
          <h2 style={{ fontSize: 15, fontWeight: 600, margin: '0 0 8px' }}>
            {keyStatus?.keys_ready ? 'Rotate Key Pair' : 'Generate Key Pair'}
          </h2>

          {keyStatus?.keys_ready ? (
            <WarningBox>
              Rotating keys will immediately invalidate all existing LICENSE_KEY.json files
              across every client deployment. You must re-download every active license from
              this portal and redistribute to all clients before their deployments stop working.
            </WarningBox>
          ) : (
            <InfoBox>
              No RSA key pair found. Generate the private and public key pair to enable
              license signing. This is a one-time setup step.
            </InfoBox>
          )}

          {generateResult && (
            <div style={{
              marginTop: 14,
              background: '#f0fdf4', border: '1px solid #86efac',
              borderRadius: 8, padding: '14px 16px', fontSize: 13,
            }}>
              <p style={{ fontWeight: 600, color: '#166534', margin: '0 0 6px' }}>
                {generateResult.message}
              </p>
              <p style={{ color: '#166534', margin: '0 0 10px' }}>
                {generateResult.warning}
              </p>
              <p style={{ fontWeight: 600, margin: '0 0 4px' }}>Next steps:</p>
              <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
                {generateResult.next_steps?.map((step, i) => (
                  <li key={i} style={{ fontSize: 12 }}>{step}</li>
                ))}
              </ol>
            </div>
          )}

          <div style={{ marginTop: 16 }}>
            {!confirmOpen ? (
              <button
                className="btn"
                onClick={() => setConfirmOpen(true)}
                style={{
                  background: keyStatus?.keys_ready ? '#dc2626' : 'var(--accent)',
                  color: '#fff',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}
              >
                <ShieldCheck size={14} />
                {keyStatus?.keys_ready ? 'Rotate Key Pair' : 'Generate Key Pair'}
              </button>
            ) : (
              <div style={{
                background: '#fff7ed', border: '1px solid #fb923c',
                borderRadius: 8, padding: '14px 16px',
              }}>
                <p style={{ fontSize: 13, fontWeight: 600, color: '#c2410c', margin: '0 0 8px' }}>
                  {keyStatus?.keys_ready
                    ? 'This will rotate the key pair and invalidate all existing licenses.'
                    : 'This will generate a new RSA-2048 key pair.'
                  }
                  {' '}Type <strong>CONFIRM</strong> to proceed.
                </p>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    value={confirmText}
                    onChange={e => setConfirmText(e.target.value)}
                    placeholder="Type CONFIRM"
                    style={{
                      border: '1px solid var(--border)', borderRadius: 6,
                      padding: '7px 12px', fontSize: 13, width: 160,
                      outline: 'none',
                    }}
                    onKeyDown={e => e.key === 'Enter' && handleGenerate()}
                    autoFocus
                  />
                  <button
                    className="btn"
                    onClick={handleGenerate}
                    disabled={confirmText !== 'CONFIRM' || generating}
                    style={{
                      background: confirmText === 'CONFIRM' ? '#dc2626' : '#d1d5db',
                      color: '#fff',
                      cursor: confirmText === 'CONFIRM' ? 'pointer' : 'not-allowed',
                    }}
                  >
                    {generating ? 'Generating...' : 'Confirm'}
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => { setConfirmOpen(false); setConfirmText(''); }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {!isSuperAdmin && (
        <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', marginTop: 8 }}>
          Key generation and rotation requires SUPERADMIN role.
        </div>
      )}
    </div>
  );
}
