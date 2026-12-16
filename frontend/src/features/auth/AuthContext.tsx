import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../../core/api/client';
import type { User } from '../../core/types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string, captchaId: string, captchaCode: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('geotwin_user');
    return raw ? (JSON.parse(raw) as User) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('geotwin_token'));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    api
      .get<User>('/authentication/me')
      .then((res) => {
        setUser(res.data);
        localStorage.setItem('geotwin_user', JSON.stringify(res.data));
      })
      .catch(() => {
        localStorage.removeItem('geotwin_token');
        localStorage.removeItem('geotwin_user');
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [token]);

  const login = async (username: string, password: string, captchaId: string, captchaCode: string) => {
    const res = await api.post<{ token: string; user: User }>('/authentication/login', {
      username,
      password,
      captchaId,
      captchaCode,
    });
    localStorage.setItem('geotwin_token', res.data.token);
    localStorage.setItem('geotwin_user', JSON.stringify(res.data.user));
    setToken(res.data.token);
    setUser(res.data.user);
  };

  const logout = () => {
    localStorage.removeItem('geotwin_token');
    localStorage.removeItem('geotwin_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
