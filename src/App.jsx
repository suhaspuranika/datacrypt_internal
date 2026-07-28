import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import ClientDetail from './pages/ClientDetail';
import Licenses from './pages/Licenses';
import FeatureFlags from './pages/FeatureFlags';
import DeploymentHealth from './pages/DeploymentHealth';
import DockerRegistry from './pages/DockerRegistry';
import Support from './pages/Support';
import AuditTrail from './pages/AuditTrail';
import KeyManagement from './pages/KeyManagement';

function ProtectedRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center',
        justifyContent: 'center', background: '#eef2f7',
      }}>
        <div style={{ color: '#7c3aed', fontWeight: 600, fontSize: 15 }}>Loading…</div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <AppProvider>
      <Layout>
        <Routes>
          <Route path="/"          element={<Dashboard />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/customers/:id" element={<ClientDetail />} />
          <Route path="/licenses"  element={<Licenses />} />
          <Route path="/features"  element={<FeatureFlags />} />
          <Route path="/health"    element={<DeploymentHealth />} />
          <Route path="/docker"    element={<DockerRegistry />} />
          <Route path="/support"   element={<Support />} />
          <Route path="/audit"     element={<AuditTrail />} />
          <Route path="/keys"      element={<KeyManagement />} />
          <Route path="*"          element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </AppProvider>
  );
}

function LoginRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <Login />;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginRedirect />} />
        <Route path="/*"     element={<ProtectedRoutes />} />
      </Routes>
    </AuthProvider>
  );
}
