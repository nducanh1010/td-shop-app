"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  AuthUser,
  clearAuthSession,
  getAccessToken,
  getSavedUser,
  loginRequest,
  refreshSessionRequest,
  saveAuthSession,
  setOnAuthExpired,
} from "@/lib/api";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    clearAuthSession();
    setUser(null);
  }, []);

  useEffect(() => {
    setOnAuthExpired(logout);
    return () => setOnAuthExpired(null);
  }, [logout]);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      const savedToken = getAccessToken();
      const savedUser = getSavedUser();
      if (savedToken && savedUser) {
        if (active) {
          setUser(savedUser);
          setIsLoading(false);
        }
        return;
      }

      try {
        const refreshed = await refreshSessionRequest();
        if (active && refreshed?.access_token) {
          saveAuthSession(refreshed.access_token, refreshed.user);
          setUser(refreshed.user);
        }
      } catch {
        // No active refresh cookie — stay unauthenticated.
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void bootstrapSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await loginRequest(username, password);
    saveAuthSession(res.access_token, res.user);
    setUser(res.user);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
