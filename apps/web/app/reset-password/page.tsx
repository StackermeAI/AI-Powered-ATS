"use client";

import Link from "next/link";
import { FormEvent, Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { confirmPasswordReset } from "@/lib/auth-api";

function ResetPasswordPageContent() {
  const searchParams = useSearchParams();
  const token = useMemo(() => searchParams.get("token") ?? "", [searchParams]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isComplete, setIsComplete] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      await confirmPasswordReset({ password, token });
      setIsComplete(true);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Password could not be reset");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-shell login-shell">
      <section className="auth-hero login-hero">
        <div className="login-hero-copy">
          <span className="auth-eyebrow">New password</span>
          <h1>Finish account recovery</h1>
          <p>Reset links are single-use and existing sessions are revoked after a successful change.</p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-card login-card">
          <h2>{isComplete ? "Password updated" : "Choose a new password"}</h2>
          {isComplete ? (
            <Link className="auth-submit login-submit" href="/login">
              Go to login
            </Link>
          ) : (
            <form className="auth-form login-form" onSubmit={handleSubmit}>
              {!token ? <div className="login-error">This reset link is missing a token.</div> : null}
              <label className="auth-field login-field">
                <span>Password</span>
                <input
                  className="auth-input login-input"
                  minLength={10}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type={showPassword ? "text" : "password"}
                  value={password}
                />
              </label>
              <label className="auth-field login-field">
                <span>Confirm password</span>
                <input
                  className="auth-input login-input"
                  minLength={10}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                />
              </label>
              <button
                className="password-toggle standalone-password-toggle"
                onClick={() => setShowPassword((current) => !current)}
                type="button"
              >
                {showPassword ? "Hide passwords" : "Show passwords"}
              </button>
              {error ? <div className="login-error">{error}</div> : null}
              <button className="auth-submit login-submit" disabled={!token || isSubmitting} type="submit">
                {isSubmitting ? "Saving..." : "Reset password"}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordPageContent />
    </Suspense>
  );
}
