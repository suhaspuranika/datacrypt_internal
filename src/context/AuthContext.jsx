import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi, setToken, clearToken, getToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]   = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true); // hydrating from stored token

  // Re-hydrate session from stored token on mount
  useEffect(() => {
    const token = getToken();
    if (!token) { setLoading(false); return; }
    authApi.me()
      .then(u => setUser(u))
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    setError('');
    try {
      const data = await authApi.login(email, password);
      setToken(data.access_token);
      const me = await authApi.me();
      setUser(me);
      return true;
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
      return false;
    }
  };

  const logout = () => {
    clearToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, error, setError, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
