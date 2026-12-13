import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from './api';
import type { ModuleKey, PermissionLevel, PermissionMap, RoleSummary } from './types';

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: RoleSummary;
  permissions: PermissionMap;
}

const LEVEL_RANK: Record<PermissionLevel, number> = { NONE: 0, VIEW: 1, FULL: 2 };

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  /** Cek akses user sekarang ke modul tertentu, minimal level apa. Owner/Developer selalu lolos. */
  can: (module: ModuleKey, minLevel?: PermissionLevel) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const token = window.localStorage.getItem('sjw_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get<AuthUser>('/api/auth/me')
      .then(setUser)
      .catch(() => {
        window.localStorage.removeItem('sjw_token');
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const result = await api.post<{ token: string; user: AuthUser }>('/api/auth/login', { email, password });
    window.localStorage.setItem('sjw_token', result.token);
    setUser(result.user);
    navigate(result.user.role.key === 'KARYAWAN' ? '/absen-saya' : '/');
  }

  function logout() {
    window.localStorage.removeItem('sjw_token');
    setUser(null);
    navigate('/login');
  }

  function can(module: ModuleKey, minLevel: PermissionLevel = 'VIEW'): boolean {
    if (!user) return false;
    if (user.role.isSuperRole) return true;
    const level = user.permissions[module] ?? 'NONE';
    return LEVEL_RANK[level] >= LEVEL_RANK[minLevel];
  }

  return <AuthContext.Provider value={{ user, loading, login, logout, can }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
