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
  clearStoredSession,
  type DashboardSession,
  type DashboardUser,
  readStoredSession,
  writeStoredSession,
} from "@/lib/auth";

type AuthContextValue = {
  isAuthenticated: boolean;
  isReady: boolean;
  user: DashboardUser | null;
  accessToken: string | null;
  signIn: (session: DashboardSession) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<DashboardSession | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    setSession(readStoredSession());
    setIsReady(true);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: session !== null,
      isReady,
      user: session?.user ?? null,
      accessToken: session?.accessToken ?? null,
      signIn: (nextSession) => {
        setSession(nextSession);
        writeStoredSession(nextSession);
      },
      signOut: () => {
        setSession(null);
        clearStoredSession();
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
