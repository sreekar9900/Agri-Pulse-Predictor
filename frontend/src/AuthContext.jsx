// AuthContext.jsx — global auth state management
import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken]   = useState(() => localStorage.getItem('agripulse_token') || null);
  const [user,  setUser]    = useState(() => {
    try { return JSON.parse(localStorage.getItem('agripulse_user')); } catch { return null; }
  });

  const login = useCallback((accessToken, userData) => {
    localStorage.setItem('agripulse_token', accessToken);
    localStorage.setItem('agripulse_user',  JSON.stringify(userData));
    setToken(accessToken);
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('agripulse_token');
    localStorage.removeItem('agripulse_user');
    setToken(null);
    setUser(null);
  }, []);

  // Auto-validate token on mount (verify it's still accepted by the backend)
  useEffect(() => {
    if (!token) return;
    fetch('http://localhost:8000/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => {
      if (!r.ok) logout();
    }).catch(() => {}); // silently ignore network errors on load
  }, []); // eslint-disable-line

  return (
    <AuthContext.Provider value={{ token, user, login, logout, isAuth: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
