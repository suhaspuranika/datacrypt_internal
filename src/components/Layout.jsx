import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { KeyRound, FilePlus2, List, LogOut } from 'lucide-react';

const NAV = [
  { to: '/',         icon: FilePlus2, label: 'Generate' },
  { to: '/licenses', icon: List,      label: 'Licenses' },
  { to: '/keys',     icon: KeyRound,  label: 'Signing Key' },
];

function Toast({ toast }) {
  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  const colors = { success: 'var(--green)', error: 'var(--red)', info: 'var(--accent)' };
  return (
    <div className={`toast toast-${toast.type}`}>
      <span style={{ color: colors[toast.type], fontWeight: 700 }}>{icons[toast.type]}</span>
      <span>{toast.message}</span>
    </div>
  );
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { toasts } = useApp();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Sidebar */}
      <aside style={{
        width: 220,
        background: '#ffffff',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
      }}>
        {/* Logo */}
        <div style={{
          padding: '18px 20px',
          borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'baseline', gap: 2,
        }}>
          <span style={{ fontWeight: 900, fontSize: 20, color: '#7c3aed', lineHeight: 1 }}>D</span>
          <span style={{ fontWeight: 700, fontSize: 16, color: '#1a1a2e', letterSpacing: '-0.5px' }}>atacryptR</span>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '12px 10px' }}>
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 12px', borderRadius: 'var(--radius-sm)',
                marginBottom: 2, textDecoration: 'none', fontSize: 13,
                fontWeight: isActive ? 600 : 400,
                color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                background: isActive ? 'var(--accent-light)' : 'transparent',
              })}
            >
              <Icon size={16} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div style={{
          padding: '12px 16px', borderTop: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.name || user?.email}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{user?.role}</div>
          </div>
          <button onClick={handleLogout} className="btn btn-icon btn-secondary" title="Sign out" style={{ padding: 6, flexShrink: 0 }}>
            <LogOut size={14} />
          </button>
        </div>
      </aside>

      {/* Main */}
      <main style={{ flex: 1, overflowY: 'auto', padding: '32px 36px', background: 'var(--bg-primary)' }}>
        <div style={{ maxWidth: 820, margin: '0 auto' }}>
          {children}
        </div>
      </main>

      {/* Toasts */}
      <div className="toast-container">
        {toasts.map(t => <Toast key={t.id} toast={t} />)}
      </div>
    </div>
  );
}
