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
  loginRequest,
  refreshSessionRequest,
} from "@/lib/api";

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_STORAGE_KEY = "td_erp_access_token";
const USER_STORAGE_KEY = "td_erp_user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      const savedToken = sessionStorage.getItem(TOKEN_STORAGE_KEY);
      const savedUser = sessionStorage.getItem(USER_STORAGE_KEY);

      if (savedToken && savedUser) {
        try {
          const parsedUser = JSON.parse(savedUser) as AuthUser;
          if (active) {
            setAccessToken(savedToken);
            setUser(parsedUser);
            setIsLoading(false);
            return;
          }
        } catch {
          sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          sessionStorage.removeItem(USER_STORAGE_KEY);
        }
      }

      try {
        const refreshed = await refreshSessionRequest();
        if (active && refreshed?.access_token) {
          setAccessToken(refreshed.access_token);
          setUser(refreshed.user);
          sessionStorage.setItem(TOKEN_STORAGE_KEY, refreshed.access_token);
          sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(refreshed.user));
        }
      } catch {
        // No active refresh cookie — user stays unauthenticated.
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
    setAccessToken(res.access_token);
    setUser(res.user);
    sessionStorage.setItem(TOKEN_STORAGE_KEY, res.access_token);
    sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
  }, []);

  const logout = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, accessToken, isLoading, login, logout }}
    >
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
