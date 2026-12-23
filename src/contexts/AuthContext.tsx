import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/services/api';
import { ApiError, onSessionExpired } from '@/services/api-client';
import {
  clearTokens,
  getRefreshToken,
  hasStoredSession,
  saveTokens,
} from '@/services/storage';
import { hasAnyPermission, hasPermission } from '@/utils/permissions';
import type { CurrentUser, LoginPayload } from '@/types/api';

interface AuthContextValue {
  user: CurrentUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  slowServer: boolean;
  login: (payload: LoginPayload) => Promise<CurrentUser>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<CurrentUser | null>;
  clearSession: () => void;
  can: (permission: string) => boolean;
  canAny: (permissions: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => hasStoredSession());
  const [slowServer, setSlowServer] = useState(false);

  const clearSession = useCallback(() => {
    clearTokens();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const refreshMe = useCallback(async (): Promise<CurrentUser | null> => {
    if (!hasStoredSession()) {
      setUser(null);
      return null;
    }
    try {
      const me = await authApi.me();
      setUser(me);
      return me;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearSession();
        return null;
      }
      throw err;
    }
  }, [clearSession]);

  useEffect(() => {
    return onSessionExpired(() => {
      setUser(null);
      queryClient.clear();
    });
  }, [queryClient]);

  useEffect(() => {
    if (!hasStoredSession()) {
      return;
    }

    let cancelled = false;
    const slowTimer = setTimeout(() => {
      if (!cancelled) setSlowServer(true);
    }, 3500);

    authApi
      .me()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch((err) => {
        if (
          !cancelled &&
          err instanceof ApiError &&
          (err.status === 401 || err.status === 403)
        ) {
          clearTokens();
          setUser(null);
        }
      })
      .finally(() => {
        clearTimeout(slowTimer);
        if (!cancelled) {
          setSlowServer(false);
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const tokens = await authApi.login(payload);
    saveTokens(tokens);
    const me = await authApi.me();
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    clearSession();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        // Ignore network errors on logout — local session is already cleared.
      }
    }
  }, [clearSession]);

  const can = useCallback(
    (permission: string) => hasPermission(user, permission),
    [user],
  );

  const canAny = useCallback(
    (permissions: string[]) => hasAnyPermission(user, permissions),
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      slowServer,
      login,
      logout,
      refreshMe,
      clearSession,
      can,
      canAny,
    }),
    [user, isLoading, slowServer, login, logout, refreshMe, clearSession, can, canAny],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
