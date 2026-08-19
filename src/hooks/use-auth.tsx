"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ROLE_PERMISSIONS } from "@/constants/nav";
import { ApiError, onUnauthorized } from "@/lib/api-client";
import { authService } from "@/services/auth.service";
import type { Permission, Session, User } from "@/types";

const STORAGE_KEY = "cms.session";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  can: (permission: Permission) => boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function isUsableSession(value: Session | null): value is Session {
  return Boolean(value?.token && !value.token.startsWith("mock.") && value.user);
}

function persistSession(next: Session | null) {
  if (next) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function permissionAliases(permission: Permission): string[] {
  const colon = permission.replaceAll(".", ":");
  return [
    permission,
    colon,
    colon.replace(":view", ":read"),
    colon.replace(":edit", ":update"),
  ];
}

function hasPermission(granted: string[], permission: Permission) {
  const aliases = new Set(permissionAliases(permission));
  return granted.some((key) => aliases.has(key));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        if (!cancelled) setLoading(false);
        return;
      }

      try {
        const parsed = JSON.parse(raw) as Session;
        if (!isUsableSession(parsed)) {
          persistSession(null);
          if (!cancelled) setLoading(false);
          return;
        }

        try {
          const profile = await authService.me(parsed.token);
          if (cancelled) return;
          persistSession(profile);
          setSession(profile);
        } catch (error) {
          if (cancelled) return;
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
            persistSession(null);
            setSession(null);
          } else {
            setSession(parsed);
          }
        }
      } catch {
        persistSession(null);
      }

      if (!cancelled) setLoading(false);
    }

    void restore();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return onUnauthorized(() => {
      persistSession(null);
      setSession(null);
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      async login(username, password) {
        const next = await authService.login(username, password);
        persistSession(next);
        setSession(next);
      },
      logout() {
        persistSession(null);
        setSession(null);
      },
      can(permission) {
        if (!session) return false;
        if (session.user.role === "SYSTEM_ADMIN") return true;
        const granted = session.permissions ?? [];
        if (granted.length > 0) {
          return hasPermission(granted, permission);
        }
        return ROLE_PERMISSIONS[session.user.role]?.includes(permission) ?? false;
      },
    }),
    [loading, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
