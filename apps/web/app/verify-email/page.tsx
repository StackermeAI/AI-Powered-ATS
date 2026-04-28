"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { verifyEmail } from "@/lib/auth-api";

function VerifyEmailPageContent() {
  const searchParams = useSearchParams();
  const token = useMemo(() => searchParams.get("token") ?? "", [searchParams]);
  const [error, setError] = useState<string | null>(null);
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    let isActive = true;

    async function runVerification() {
      if (!token) {
        setError("This verification link is missing a token.");
        return;
      }

      try {
        await verifyEmail({ token });

        if (isActive) {
          setIsVerified(true);
        }
      } catch (verificationError) {
        if (isActive) {
          setError(verificationError instanceof Error ? verificationError.message : "Email could not be verified");
        }
      }
    }

    void runVerification();

    return () => {
      isActive = false;
    };
  }, [token]);

  return (
    <main className="auth-shell login-shell">
      <section className="auth-hero login-hero">
        <div className="login-hero-copy">
          <span className="auth-eyebrow">Email verification</span>
          <h1>Secure your account</h1>
          <p>Verified email keeps account recovery and administrative access trustworthy.</p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-card login-card">
          <h2>{isVerified ? "Email verified" : "Verifying email"}</h2>
          <p>{isVerified ? "Your email address is verified." : "Checking your verification token."}</p>
          {error ? <div className="login-error">{error}</div> : null}
          <Link className="auth-submit login-submit" href="/login">
            Go to login
          </Link>
        </div>
      </section>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailPageContent />
    </Suspense>
  );
}
