import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { keysApi, getToken } from '../services/api';
import { KeyRound, Download, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function Keys() {
  const { addToast } = useApp();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setStatus(await keysApi.status());
    } catch (err) {
      addToast('Failed to load key status: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await keysApi.generate();
      addToast('Key pair generated', 'success');
      setConfirm(false);
      await load();
    } catch (err) {
      addToast('Key generation failed: ' + err.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const downloadPublicKey = async () => {
    try {
      const res = await fetch(keysApi.publicKeyUrl(), {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'dataprowess_public.pem'; a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      addToast('Download failed: ' + err.message, 'error');
    }
  };

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  const ready = status?.keys_ready;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Signing Key</div>
          <div className="page-subtitle">RSA key pair used to sign every license</div>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          {ready
            ? <><CheckCircle2 size={20} color="var(--green)" /><strong>Key pair ready</strong></>
            : <><AlertTriangle size={20} color="var(--amber)" /><strong>No key pair yet</strong></>}
        </div>

        {ready ? (
          <>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
              Licenses are signed with the private key. Share the public key so client deployments can verify them.
            </p>
            {status?.public_key_pem && (
              <pre style={{
                background: 'var(--bg-hover)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)', padding: 14, fontSize: 11,
                overflowX: 'auto', color: 'var(--text-secondary)', marginBottom: 16,
                whiteSpace: 'pre-wrap', wordBreak: 'break-all',
              }}>{status.public_key_pem}</pre>
            )}
            <button className="btn btn-primary" onClick={downloadPublicKey}>
              <Download size={14} /> Download public key
            </button>
          </>
        ) : (
          <>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
              Generate a key pair before issuing licenses. You only do this once.
            </p>
            {!confirm ? (
              <button className="btn btn-primary" onClick={() => setConfirm(true)}>
                <KeyRound size={14} /> Generate key pair
              </button>
            ) : (
              <div style={{
                background: '#fffbeb', border: '1px solid #f59e0b',
                borderRadius: 6, padding: '12px 16px',
              }}>
                <div style={{ fontSize: 13, color: '#92400e', marginBottom: 12 }}>
                  Generating a new key pair invalidates every previously signed license.
                  Only do this on first setup or after a key breach.
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-primary btn-sm" onClick={handleGenerate} disabled={generating}>
                    {generating ? 'Generating…' : 'Yes, generate'}
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => setConfirm(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
