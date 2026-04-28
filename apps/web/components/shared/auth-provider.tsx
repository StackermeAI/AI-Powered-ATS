"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  type DashboardSession,
  type DashboardUser,
} from "@/lib/auth";
import { getCurrentSession, logoutSession } from "@/lib/auth-api";

type AuthContextValue = {
  isAuthenticated: boolean;
  isReady: boolean;
  user: DashboardUser | null;
  accessToken: string | null;
  signIn: (session: DashboardSession) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<DashboardSession | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isActive = true;

    async function loadSession() {
      try {
        const currentSession = await getCurrentSession();

        if (isActive) {
          setSession(currentSession);
        }
      } catch {
        if (isActive) {
          setSession(null);
        }
      } finally {
        if (isActive) {
          setIsReady(true);
        }
      }
    }

    void loadSession();

    return () => {
      isActive = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: session !== null,
      isReady,
      user: session?.user ?? null,
      accessToken: session ? "cookie-session" : null,
      signIn: (nextSession) => {
        setSession(nextSession);
      },
      signOut: async () => {
        try {
          await logoutSession();
        } finally {
          setSession(null);
        }
      },
    }),
    [isReady, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuthContext must be used inside AuthProvider");
  }

  return context;
}
