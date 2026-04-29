"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button } from "@/components/shared";
import { useAuthContext } from "@/components/shared/auth-provider";
import { loginWithPassword } from "@/lib/auth-api";

function LoginPageContent() {
  const { signIn } = useAuthContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const nextPath = searchParams.get("next") ?? "/dashboard";

  return (
    <main className="auth-shell login-shell">
      <section className="auth-hero login-hero">
        <div className="login-hero-top">
          <div className="auth-brand login-brand">
            {/* <div className="auth-brand-mark login-brand-mark">SA</div>
            <span>StackermeAI</span> */}
          </div>
          <span className="login-trust-pill">SOC-ready hiring workspace</span>
        </div>

        <div className="login-hero-copy">
          <span className="auth-eyebrow">Recruiter cockpit</span>
          <h1>AI-powered hiring, organized around trust.</h1>
          <p>
            Score candidates, move pipeline stages, and keep every recruiter decision traceable in
            one calm operating workspace.
          </p>
        </div>

        <div className="login-intelligence-card">
          <div className="login-intelligence-header">
            <span>Live hiring intelligence</span>
            <strong>92%</strong>
          </div>
          <div className="login-signal-bars" aria-hidden="true">
            <span style={{ height: "44%" }} />
            <span style={{ height: "72%" }} />
            <span style={{ height: "58%" }} />
            <span style={{ height: "88%" }} />
            <span style={{ height: "66%" }} />
          </div>
          <div className="login-signal-grid">
            <div>
              <strong>AI match</strong>
              <span>Explainable scorecards</span>
            </div>
            <div>
              <strong>Audit trail</strong>
              <span>Notes, stages, activity</span>
            </div>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card login-card">
          <div className="login-card-brand">
            <div className="login-card-mark">AI</div>
            <div>
              <strong>Welcome back</strong>
              <span>AI-powered hiring workspace</span>
            </div>
          </div>

          <div className="login-card-heading">
            <h2>Sign in to StackermeAI</h2>
            <p>Open your recruiter command center and continue the hiring work that matters.</p>
          </div>

          <form
            className="auth-form login-form"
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
            <div className="auth-field login-field">
              <label htmlFor="login-email">Work email</label>
              <div className="login-input-shell">
                <span className="login-input-icon" aria-hidden="true">
                  @
                </span>
                <input
                  className="auth-input login-input"
                  id="login-email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="recruiter@company.com"
                  type="email"
                  value={email}
                />
              </div>
            </div>

            <div className="auth-field login-field">
              <label htmlFor="login-password">Password</label>
              <div className="login-input-shell">
                <span className="login-input-icon" aria-hidden="true">
                  *
                </span>
                <input
                  className="auth-input login-input"
                  id="login-password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                />
                <button
                  className="password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  type="button"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {errorMessage ? <div className="login-error">{errorMessage}</div> : null}

            <Button className="auth-submit login-submit" isLoading={isSubmitting} type="submit">
              {isSubmitting ? "Signing in..." : "Open recruiter dashboard"}
            </Button>
          </form>

          <div className="auth-link-row login-link-row">
            <span>Don&apos;t have an account?</span>
            <Link className="auth-link" href="/register">
              Create one →
            </Link>
          </div>
          <div className="auth-link-row login-link-row">
            <span>Need a new password?</span>
            <Link className="auth-link" href="/forgot-password">
              Reset password
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}
