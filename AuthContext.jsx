import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as authApi from './api/auth.js';
import { setToken, setUnauthorizedHandler } from './api/request.js';

const STORAGE_KEY = 'session';
const AuthContext = createContext(null);

function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const { token, user } = JSON.parse(raw);
    return token && user ? { token, user } : null;
  } catch {
    return null;
  }
}

function saveSession(session) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: session.token, user: session.user }));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    }
}

export function AuthProvider({ children }) {
    const [session, setSession] = useState(() => {
    const stored = loadSession();
    setToken(stored?.token ?? null);
    return stored;
  });
  const [notice, setNotice] = useState('');

  const logout = useCallback(() => {
    setToken(null);
    saveSession(null);
    setSession(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      setNotice('Your session has expired. Please log in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const startSession = (data) => {
    const next = { token: data.token, user: data.user };
    setToken(next.token);
    saveSession(next);
    setSession(next);
    setNotice('');
  };

  const login = async (email, password) => {
    startSession(await authApi.login(email, password));
  };

  const register = async (email, password) => {
    await authApi.register(email, password);
    await login(email, password);
  };

  const value = {
    user: session?.user ?? null,
    token: session?.token ?? null,
    notice,
    login,
    register,
    logout,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}