import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Eye, EyeOff } from 'lucide-react';

/* ── DatacryptR wordmark ───────────────────────────────────────────── */
function Wordmark() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
      {/* Bold purple "D" box */}
      <span style={{
        fontWeight: 900,
        fontSize: 32,
        color: '#7c3aed',
        fontFamily: 'inherit',
        lineHeight: 1,
      }}>D</span>
      <span style={{
        fontWeight: 700,
        fontSize: 28,
        color: '#1a1a2e',
        fontFamily: 'inherit',
        lineHeight: 1,
        letterSpacing: '-0.5px',
      }}>atacryptR</span>
    </div>
  );
}

/* ── Cyber-shield illustration (pure SVG, no external deps) ───────── */
function CyberIllustration() {
  return (
    <svg viewBox="0 0 420 360" fill="none" xmlns="http://www.w3.org/2000/svg"
      style={{ width: '100%', maxWidth: 380, height: 'auto' }}>
      {/* Glow ellipse */}
      <ellipse cx="210" cy="310" rx="140" ry="22" fill="#c4b5fd" fillOpacity="0.35" />

      {/* Laptop base */}
      <rect x="70" y="220" width="280" height="16" rx="6" fill="#a78bfa" />
      {/* Laptop screen frame */}
      <rect x="95" y="110" width="230" height="115" rx="8" fill="#6d28d9" />
      {/* Screen */}
      <rect x="103" y="118" width="214" height="99" rx="5" fill="#1e1b4b" />
      {/* Screen glare */}
      <rect x="103" y="118" width="214" height="99" rx="5"
        fill="url(#screenGlare)" fillOpacity="0.25" />

      {/* Laptop keyboard area */}
      <rect x="95" y="225" width="230" height="10" rx="4" fill="#7c3aed" />

      {/* Shield body */}
      <path d="M210 60 L260 90 V155 C260 185 210 210 210 210 C210 210 160 185 160 155 V90 Z"
        fill="url(#shieldGrad)" />
      {/* Shield shine */}
      <path d="M210 68 L252 94 V155 C252 181 215 203 210 206 V68 Z"
        fill="white" fillOpacity="0.08" />
      {/* Lock body */}
      <rect x="197" y="140" width="26" height="22" rx="4" fill="white" fillOpacity="0.9" />
      {/* Lock shackle */}
      <path d="M202 140 V130 C202 122 218 122 218 130 V140"
        stroke="white" strokeWidth="4" strokeLinecap="round" fill="none" strokeOpacity="0.9" />
      {/* Lock keyhole */}
      <circle cx="210" cy="151" r="4" fill="#7c3aed" />

      {/* Floating cubes */}
      <g opacity="0.75">
        <rect x="42"  y="160" width="28" height="28" rx="5" fill="#a78bfa" transform="rotate(-12 56 174)" />
        <rect x="350" y="155" width="22" height="22" rx="4" fill="#60a5fa" transform="rotate(10 361 166)" />
        <rect x="60"  y="248" width="18" height="18" rx="3" fill="#818cf8" transform="rotate(-6 69 257)" />
        <rect x="340" y="230" width="24" height="24" rx="4" fill="#93c5fd" transform="rotate(15 352 242)" />
      </g>

      {/* Gear top-right */}
      <g transform="translate(310,88)" opacity="0.65">
        <circle cx="16" cy="16" r="10" stroke="#a78bfa" strokeWidth="3" fill="none" />
        <circle cx="16" cy="16" r="4"  fill="#a78bfa" />
        {[0,45,90,135,180,225,270,315].map((deg, i) => (
          <rect key={i} x="14" y="3" width="4" height="6" rx="1" fill="#a78bfa"
            transform={`rotate(${deg} 16 16)`} />
        ))}
      </g>

      {/* Gear bottom-left */}
      <g transform="translate(82,248)" opacity="0.55">
        <circle cx="14" cy="14" r="8" stroke="#818cf8" strokeWidth="2.5" fill="none" />
        <circle cx="14" cy="14" r="3" fill="#818cf8" />
        {[0,60,120,180,240,300].map((deg, i) => (
          <rect key={i} x="12.5" y="3" width="3" height="5" rx="1" fill="#818cf8"
            transform={`rotate(${deg} 14 14)`} />
        ))}
      </g>

      {/* Connection dots */}
      <circle cx="148" cy="295" r="14" fill="#c4b5fd" fillOpacity="0.5" />
      <circle cx="148" cy="295" r="7"  fill="#a78bfa" fillOpacity="0.7" />
      <circle cx="270" cy="298" r="10" fill="#bfdbfe" fillOpacity="0.5" />
      <circle cx="270" cy="298" r="5"  fill="#93c5fd" fillOpacity="0.8" />

      {/* Connector lines */}
      <line x1="148" y1="295" x2="210" y2="300" stroke="#a78bfa" strokeWidth="1.5" strokeOpacity="0.4" />
      <line x1="270" y1="298" x2="210" y2="300" stroke="#93c5fd" strokeWidth="1.5" strokeOpacity="0.4" />

      {/* Gradient defs */}
      <defs>
        <linearGradient id="shieldGrad" x1="160" y1="60" x2="260" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%"   stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#4c1d95" />
        </linearGradient>
        <linearGradient id="screenGlare" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%"   stopColor="white" stopOpacity="1" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════════════
   LOGIN PAGE
═══════════════════════════════════════════════════════════════════════ */
export default function Login() {
  const { login, error, setError } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [loading, setLoading]   = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    await login(username, password);
    setLoading(false);
  };

  /* shared input style */
  const inputStyle = {
    width: '100%',
    padding: '11px 14px',
    border: '1px solid #dde1ea',
    borderRadius: 8,
    fontSize: 14,
    color: '#1a1a2e',
    background: '#fff',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s',
  };

  const labelStyle = {
    display: 'block',
    marginBottom: 6,
    fontSize: 13,
    fontWeight: 600,
    color: '#374151',
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#eef2f7',
      fontFamily: "'Inter', 'Segoe UI', sans-serif",
      padding: '20px',
    }}>

      {/* Card */}
      <div style={{
        display: 'flex',
        width: '100%',
        maxWidth: 920,
        minHeight: 480,
        background: '#f5f7fc',
        borderRadius: 16,
        boxShadow: '0 8px 40px rgba(0,0,0,0.10)',
        overflow: 'hidden',
      }}>

        {/* ── LEFT: Illustration ───────────────────────────────────── */}
        <div style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(145deg, #eef2ff 0%, #e0e7ff 100%)',
          padding: '40px 32px',
          borderRight: '1px solid #dde1ea',
        }}>
          <CyberIllustration />
        </div>

        {/* ── RIGHT: Form ──────────────────────────────────────────── */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '48px 44px',
          background: '#f5f7fc',
        }}>

          {/* Logo */}
          <div style={{ marginBottom: 28 }}>
            <Wordmark />
            <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4, letterSpacing: '0.5px' }}>
              Admin Portal
            </div>
          </div>

          <form onSubmit={handleSubmit} autoComplete="off">

            {/* Username */}
            <div style={{ marginBottom: 16 }}>
              <label style={labelStyle}>Username</label>
              <input
                style={inputStyle}
                type="text"
                placeholder="Username"
                value={username}
                onChange={e => { setUsername(e.target.value); setError(''); }}
                autoFocus
                autoComplete="username"
              />
            </div>

            {/* Password */}
            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  style={{ ...inputStyle, paddingRight: 40 }}
                  type={showPw ? 'text' : 'password'}
                  placeholder="Password"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(''); }}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  style={{
                    position: 'absolute', right: 12, top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none', border: 'none',
                    cursor: 'pointer', color: '#9ca3af', padding: 0,
                    display: 'flex', alignItems: 'center',
                  }}
                  tabIndex={-1}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: 6,
                padding: '9px 12px',
                color: '#dc2626',
                fontSize: 13,
                marginBottom: 16,
              }}>
                {error}
              </div>
            )}

            {/* Login button */}
            <button
              type="submit"
              disabled={loading || !username || !password}
              style={{
                width: '100%',
                padding: '12px',
                background: loading || !username || !password
                  ? '#a78bfa'
                  : 'linear-gradient(90deg,#7c3aed,#6d28d9)',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontSize: 15,
                fontWeight: 600,
                cursor: loading || !username || !password ? 'not-allowed' : 'pointer',
                transition: 'opacity 0.2s',
                letterSpacing: '0.3px',
              }}
            >
              {loading ? 'Signing in…' : 'Login'}
            </button>
          </form>

          {/* Footer */}
          <div style={{
            marginTop: 28,
            fontSize: 11,
            color: '#9ca3af',
            textAlign: 'center',
          }}>
            Copyright © {new Date().getFullYear()} Data Prowess Pvt. Ltd. All Rights Reserved.
          </div>

        </div>
      </div>
    </div>
  );
}
