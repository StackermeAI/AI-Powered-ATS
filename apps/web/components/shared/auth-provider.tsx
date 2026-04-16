"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

type AuthRole = "ADMIN" | "RECRUITER" | "HIRING_MANAGER";

export type DashboardUser = {
  id: string;
  name: string;
  email: string;
  role: AuthRole;
  organizationName: string;
};

type AuthContextValue = {
  isAuthenticated: boolean;
  isReady: boolean;
  user: DashboardUser | null;
  signIn: (user?: Partial<DashboardUser>) => void;
  signOut: () => void;
};

const AUTH_STORAGE_KEY = "ats-dashboard-session";

const defaultRecruiter: DashboardUser = {
  id: "recruiter-demo",
  name: "Maya Carter",
  email: "maya@stackhire.demo",
  role: "RECRUITER",
  organizationName: "StackHire Labs",
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredUser() {
  if (typeof window === "undefined") {
    return null;
  }

  const storedValue = window.localStorage.getItem(AUTH_STORAGE_KEY);

  if (!storedValue) {
    return null;
  }

  try {
    return JSON.parse(storedValue) as DashboardUser;
  } catch {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    setUser(readStoredUser());
    setIsReady(true);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: user !== null,
      isReady,
      user,
      signIn: (partialUser) => {
        const nextUser = { ...defaultRecruiter, ...partialUser };
        setUser(nextUser);
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
      },
      signOut: () => {
        setUser(null);
        window.localStorage.removeItem(AUTH_STORAGE_KEY);
      },
    }),
    [isReady, user],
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
