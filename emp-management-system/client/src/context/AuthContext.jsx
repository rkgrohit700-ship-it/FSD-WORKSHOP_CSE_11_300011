import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('workpulse_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('workpulse_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('workpulse_token')));

  useEffect(() => {
    async function verifySession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get('/auth/me');
        setUser(res.data.user);
        localStorage.setItem('workpulse_user', JSON.stringify(res.data.user));
      } catch {
        localStorage.removeItem('workpulse_token');
        localStorage.removeItem('workpulse_user');
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    verifySession();
  }, [token]);

  function setSession(newToken, newUser) {
    localStorage.setItem('workpulse_token', newToken);
    localStorage.setItem('workpulse_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    setSession(res.data.token, res.data.user);
    return res.data.user;
  }

  async function register(payload) {
    const res = await api.post('/auth/register', payload);
    setSession(res.data.token, res.data.user);
    return res.data.user;
  }

  function logout() {
    localStorage.removeItem('workpulse_token');
    localStorage.removeItem('workpulse_user');
    setToken(null);
    setUser(null);
  }

  const isAdminOrHR = user && ['Admin', 'HR'].includes(user.role);
  const isManagerOrAbove = user && ['Admin', 'HR', 'Manager'].includes(user.role);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
        setSession,
        isAdminOrHR,
        isManagerOrAbove,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
