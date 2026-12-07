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

