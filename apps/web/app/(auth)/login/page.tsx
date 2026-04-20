"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { useAuthContext } from "@/components/shared/auth-provider";
import { loginWithPassword } from "@/lib/auth-api";

export default function LoginPage() {
  const { signIn } = useAuthContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("ChangeMe123!");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const nextPath = searchParams.get("next") ?? "/dashboard";

  return (
    <main className="auth-shell">
      <section className="auth-hero">
        <div className="auth-brand">
          <div className="auth-brand-mark">AI</div>
          <span>AI Powered ATS</span>
        </div>

        <div>
          <span className="auth-eyebrow">Recruiter cockpit</span>
          <h1>Move from role launch to hire without losing the thread.</h1>
          <p>
            This dashboard shell gives recruiters a protected workspace, fast navigation, and a
            calmer operating surface for jobs, candidates, applications, interviews, and analytics.
          </p>
        </div>

        <div className="auth-highlights">
          <div className="auth-highlight">
            <strong>Protected</strong>
            <span>Recruiter pages stay behind a real authenticated session.</span>
          </div>
          <div className="auth-highlight">
            <strong>Scoped</strong>
            <span>Navigation is tuned for recruiter workflows, not a generic admin menu.</span>
          </div>
          <div className="auth-highlight">
            <strong>Ready</strong>
            <span>The dashboard now signs into the live API instead of a placeholder shell.</span>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <h2>Sign in</h2>
          <p>Open the recruiter dashboard with your live API account.</p>

          <form
            className="auth-form"
            onSubmit={async (event) => {
              event.preventDefault();
              setErrorMessage(null);
              setIsSubmitting(true);

              try {
                const session = await loginWithPassword({ email, password });
                signIn(session);
                router.push(nextPath);
              } catch (error) {
                setErrorMessage(
                  error instanceof Error ? error.message : "We could not sign you in right now.",
                );
              } finally {
                setIsSubmitting(false);
              }
            }}
          >
            <div className="auth-field">
              <label htmlFor="login-email">Work email</label>
              <input
                className="auth-input"
                id="login-email"
                onChange={(event) => setEmail(event.target.value)}
                value={email}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="login-password">Password</label>
              <input
                className="auth-input"
                id="login-password"
                onChange={(event) => setPassword(event.target.value)}
                type="password"
                value={password}
              />
            </div>

            {errorMessage ? <div className="job-form-error">{errorMessage}</div> : null}

            <button className="auth-submit" type="submit">
              {isSubmitting ? "Signing in..." : "Open recruiter dashboard"}
            </button>
          </form>

          <div className="auth-helper">
            Seeded demo credentials default to `admin@example.com` and `ChangeMe123!` unless your
            environment overrides them.
          </div>

          <div className="auth-link-row">
            <span>Need an account shell too?</span>
            <Link className="auth-link" href="/register">
              Go to register
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
