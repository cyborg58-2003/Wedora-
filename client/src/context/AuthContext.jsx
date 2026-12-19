import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../lib/api';

const AuthContext = createContext(null);

export function getDashboardRoute(role) {
  if (role === 'Admin') return '/admin';
  if (role === 'Owner') return '/owner';
  return '/bookings';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('wedora_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('wedora_token'));
  const [checking, setChecking] = useState(() => {
    const hasToken = Boolean(localStorage.getItem('wedora_token'));
    const hasUser = Boolean(localStorage.getItem('wedora_user'));
    return hasToken && !hasUser;
  });
  const [loading, setLoading] = useState(false);

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('wedora_token');
    localStorage.removeItem('wedora_user');
  }, []);

  useEffect(() => {
    const onUnauthorized = () => clearSession();
    window.addEventListener('wedora:unauthorized', onUnauthorized);
    return () => window.removeEventListener('wedora:unauthorized', onUnauthorized);
  }, [clearSession]);

  useEffect(() => {
    if (!token) {
      setChecking(false);
      return;
    }
    if (!localStorage.getItem('wedora_user')) {
      setChecking(true);
    }
    api
      .get('/profile')
      .then((res) => {
        if (res.data?.user) {
          setUser(res.data.user);
          localStorage.setItem('wedora_user', JSON.stringify(res.data.user));
        }
      })
      .catch((err) => {
        if (err.response?.status === 401 || err.response?.status === 403) {
          clearSession();
        }
      })
      .finally(() => setChecking(false));
  }, [token, clearSession]);

  const setSession = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    if (newToken) localStorage.setItem('wedora_token', newToken);
    if (newUser) localStorage.setItem('wedora_user', JSON.stringify(newUser));
  };

  const logout = () => {
    const currentToken = token || localStorage.getItem('wedora_token');
    // Immediately clear local session so UI signs out in 0ms without blocking on PHP server queue
    clearSession();
    // Revoke Sanctum token on Laravel backend in the background
    if (currentToken) {
      api
        .post(
          '/auth/logout',
          {},
          {
            timeout: 4000,
            headers: { Authorization: `Bearer ${currentToken}` },
          }
        )
        .catch(() => {});
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, token, checking, loading, setLoading, setSession, logout }}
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
