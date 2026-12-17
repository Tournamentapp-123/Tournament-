import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api.js';
import { arenaSocket } from '../lib/ws.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(true);
  const [wsStatus, setWsStatus] = useState('disconnected');

  useEffect(() => {
    const unsub = arenaSocket.on('ws_status', ({ status }) => {
      setWsStatus(status);
    });
    return unsub;
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!token) {
        arenaSocket.disconnect();
        if (active) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      try {
        const res = await apiRequest('/api/auth/me', { token });
        if (active) {
          setUser(res.user);
          arenaSocket.connect(token);
        }
      } catch {
        setStoredToken('');
        arenaSocket.disconnect();
        if (active) {
          setToken('');
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, [token]);

  async function login(username, password) {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    });
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    arenaSocket.connect(res.token);
    return res.user;
  }

  async function register(username, displayName, password) {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { username, displayName, password },
    });
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    arenaSocket.connect(res.token);
    return res.user;
  }

  function logout() {
    setStoredToken('');
    setToken('');
    setUser(null);
    arenaSocket.disconnect();
  }

  async function refreshUser() {
    if (!token) return;
    const res = await apiRequest('/api/auth/me', { token });
    setUser(res.user);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        wsStatus,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
