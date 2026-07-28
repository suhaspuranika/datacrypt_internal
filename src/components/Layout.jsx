import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import {
  LayoutDashboard, Users, Key, Flag, Activity,
  Container, LifeBuoy, ScrollText, LogOut, Menu, X,
  ChevronRight, Bell, ShieldCheck, KeyRound,
} from 'lucide-react';

const NAV = [
  { to: '/',          icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/customers', icon: Users,           label: 'Customer Registry' },
  { to: '/licenses',  icon: Key,             label: 'License Management' },
  { to: '/features',  icon: Flag,            label: 'Feature Flags' },
  { to: '/health',    icon: Activity,        label: 'Deployment Health' },
  { to: '/docker',    icon: Container,       label: 'Docker Registry' },
  { to: '/support',   icon: LifeBuoy,        label: 'Support Dashboard' },
  { to: '/audit',     icon: ScrollText,      label: 'Audit Trail' },
  { to: '/keys',      icon: KeyRound,        label: 'Key Management' },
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
  const { toasts, deployments } = useApp();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // count offline deployments for the badge
  const staleCount = deployments.filter(d => {
    if (!d.last_seen) return false;
    return (Date.now() - new Date(d.last_seen)) / 3600000 > 48;
  }).length;

  const handleLogout = () => { logout(); navigate('/'); };

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Sidebar overlay (mobile) */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(124,58,237,0.15)', zIndex: 99 }}
        />
      )}

      {/* Sidebar */}
      <aside style={{
        width: 'var(--sidebar-width)',
        background: '#ffffff',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        position: 'fixed',
        top: 0, bottom: 0, left: 0,
        zIndex: 100,
        transform: sidebarOpen ? 'translateX(0)' : undefined,
        transition: 'transform 0.2s',
        boxShadow: '2px 0 12px rgba(124,58,237,0.06)',
      }}>
        {/* Logo */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          height: 'var(--header-height)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ fontWeight: 900, fontSize: 22, color: '#7c3aed', lineHeight: 1 }}>D</span>
            <span style={{ fontWeight: 700, fontSize: 18, color: '#1a1a2e', lineHeight: 1, letterSpacing: '-0.5px' }}>atacryptR</span>
          </div>
          <div style={{
            marginLeft: 4,
            fontSize: '9px', fontWeight: 700, letterSpacing: '0.8px',
            textTransform: 'uppercase', color: '#9ca3af',
            border: '1px solid var(--border)',
            borderRadius: 4, padding: '2px 5px',
          }}>Admin</div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '12px 10px', overflowY: 'auto' }}>
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setSidebarOpen(false)}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                marginBottom: '2px',
                textDecoration: 'none',
                fontSize: '13px',
                fontWeight: isActive ? 600 : 400,
                color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                background: isActive ? 'var(--accent-light)' : 'transparent',
                borderLeft: isActive ? '3px solid var(--accent)' : '3px solid transparent',
                transition: 'all 0.1s',
              })}
            >
              <Icon size={16} />
              <span style={{ flex: 1 }}>{label}</span>
              {label === 'Deployment Health' && staleCount > 0 && (
                <span style={{
                  background: 'var(--amber)', color: '#000',
                  borderRadius: '10px', fontSize: '10px', fontWeight: 700,
                  padding: '1px 6px',
                }}>{staleCount}</span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div style={{
          padding: '12px 16px',
          borderTop: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}>
          <div style={{
            width: 32, height: 32, borderRadius: '50%',
            background: 'var(--accent-light)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <ShieldCheck size={14} color="var(--accent)" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '13px', fontWeight: 600, truncate: true }}>{user?.name || user?.email}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{user?.role}</div>
          </div>
          <button
            onClick={handleLogout}
            className="btn btn-icon btn-secondary"
            title="Sign out"
            style={{ padding: '6px', flexShrink: 0 }}
          >
            <LogOut size={14} />
          </button>
        </div>
      </aside>

      {/* Main */}
      <div style={{
        flex: 1,
        marginLeft: 'var(--sidebar-width)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}>
        {/* Top bar */}
        <header style={{
          height: 'var(--header-height)',
          background: '#ffffff',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 24px',
          gap: '12px',
          flexShrink: 0,
          boxShadow: '0 1px 4px rgba(124,58,237,0.06)',
        }}>
          <button
            className="btn btn-icon btn-secondary"
            onClick={() => setSidebarOpen(v => !v)}
            style={{ display: 'none' }}
          >
            <Menu size={16} />
          </button>
          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', boxShadow: '0 0 6px var(--green)' }} />
            admin.dataprowess.com
          </div>
        </header>

        {/* Page content */}
        <main style={{ flex: 1, overflowY: 'auto', padding: '24px', background: 'var(--bg-primary)' }}>
          {children}
        </main>
      </div>

      {/* Toasts */}
      <div className="toast-container">
        {toasts.map(t => <Toast key={t.id} toast={t} />)}
      </div>
    </div>
  );
}
