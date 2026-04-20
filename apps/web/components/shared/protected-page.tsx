"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuthContext } from "./auth-provider";

export function ProtectedPage({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isReady } = useAuthContext();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isReady || isAuthenticated) {
      return;
    }

    const next = pathname ? `?next=${encodeURIComponent(pathname)}` : "";
    router.replace(`/login${next}`);
  }, [isAuthenticated, isReady, pathname, router]);

  if (!isReady) {
    return (
      <div className="empty-protected">
        <div className="empty-protected-card">
          <h2>Loading your recruiter workspace</h2>
          <p>We&apos;re checking your authenticated recruiter session before rendering the dashboard.</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-protected">
        <div className="empty-protected-card">
          <h2>Sign in to open the recruiter dashboard</h2>
          <p>The dashboard is protected and only renders once a valid account session exists.</p>
          <div className="empty-actions">
            <Link className="hero-primary" href="/login">
              Go to login
            </Link>
            <Link className="hero-secondary" href="/register">
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
