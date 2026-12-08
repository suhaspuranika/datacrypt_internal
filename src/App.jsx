import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Generate from './pages/Generate';
import Licenses from './pages/Licenses';
import Keys from './pages/Keys';

function Loading() {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center',
      justifyContent: 'center', background: '#eef2f7',
    }}>
      <div style={{ color: '#7c3aed', fontWeight: 600, fontSize: 15 }}>Loading…</div>
    </div>
  );
}

function ProtectedRoutes() {
  const { user, loading } = useAuth();

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <AppProvider>
      <Layout>
        <Routes>
          <Route path="/"         element={<Generate />} />
          <Route path="/licenses" element={<Licenses />} />
          <Route path="/keys"     element={<Keys />} />
          <Route path="*"         element={<Navigate to="/" replace />} />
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
