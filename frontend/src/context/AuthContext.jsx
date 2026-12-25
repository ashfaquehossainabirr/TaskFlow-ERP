import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../api/axios';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    // Without a token the stored profile is useless, and it may be damaged.
    if (!localStorage.getItem('taskflow_token')) return null;
    try {
      return JSON.parse(localStorage.getItem('taskflow_user'));
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const token = localStorage.getItem('taskflow_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('taskflow_user', JSON.stringify(res.data.user));
      })
      .catch((err) => {
        // Only a rejected login ends the session. A slow or unreachable server must
        // not sign the user out.
        const status = err.response?.status;
        if (status !== 401 && status !== 403) return;
        localStorage.removeItem('taskflow_token');
        localStorage.removeItem('taskflow_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);
  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', {
      email,
      password,
    });
    localStorage.setItem('taskflow_token', res.data.token);
    localStorage.setItem('taskflow_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  }, []);
  const logout = useCallback(() => {
    localStorage.removeItem('taskflow_token');
    localStorage.removeItem('taskflow_user');
    setUser(null);
  }, []);
  const updateProfile = useCallback(async (name, email) => {
    const payload = email !== undefined ? { name, email } : { name };
    const res = await api.put('/auth/profile', payload);
    localStorage.setItem('taskflow_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  }, []);
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const res = await api.put('/auth/password', { currentPassword, newPassword });
    return res.data;
  }, []);
  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        updateProfile,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
