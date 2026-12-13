import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AuthUser, UserRole } from '../types/domain';

interface BootstrapStatus {
  claimed: boolean;
  envConfigured: boolean;
  defaultAdminEmail: string;
  availableRoles: { email: string; role: UserRole; name: string; unit: string }[];
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  canSwitchRoles: boolean;
  bootstrapStatus: BootstrapStatus | null;
  refreshBootstrap: () => Promise<void>;
  setSession: (token: string, user: AuthUser, canSwitchRoles?: boolean) => void;
  switchRole: (role: UserRole) => Promise<void>;
  logout: () => void;
  apiFetch: <T>(url: string, options?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Token kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [canSwitchRoles, setCanSwitchRoles] = useState(false);
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/bootstrap-status');
      if (res.ok) {
        const data = (await res.json()) as BootstrapStatus;
        setBootstrapStatus(data);
      }
    } catch {
      // ignore transient startup
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setCanSwitchRoles(false);
  }, []);

  // 60-minute session inactivity timeout
  useEffect(() => {
    if (!token) return;
    const resetTimer = () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => {
        logout();
      }, 60 * 60 * 1000);
    };
    resetTimer();
    window.addEventListener('mousemove', resetTimer);
    window.addEventListener('keydown', resetTimer);
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('keydown', resetTimer);
    };
  }, [token, logout]);

  const setSession = useCallback((newToken: string, newUser: AuthUser, allowRoleSwitch = false) => {
    setToken(newToken);
    setUser(newUser);
    setCanSwitchRoles(allowRoleSwitch || newUser.role === 'Admin');
  }, []);

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers);
      if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const res = await fetch(url, { ...options, headers });
      if (res.status === 401) {
        logout();
        throw new Error('Session expired. Please sign in again.');
      }
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(errBody.error || `Request failed (${res.status})`);
      }
      return (await res.json()) as T;
    },
    [token, logout]
  );

  const switchRole = useCallback(
    async (role: UserRole) => {
      const data = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/switch-role', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      setToken(data.token);
      setUser(data.user);
    },
    [apiFetch]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        canSwitchRoles,
        bootstrapStatus,
        refreshBootstrap,
        setSession,
        switchRole,
        logout,
        apiFetch,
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
