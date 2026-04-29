"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { requestPasswordReset } from "@/lib/auth-api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await requestPasswordReset({ email });
      setIsSubmitted(true);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Password reset could not be requested");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-shell login-shell">
      <section className="auth-hero login-hero">
        <div className="login-hero-copy">
          <span className="auth-eyebrow">Account recovery</span>
          <h1>Reset your password securely</h1>
          <p>We send a one-time link and never reveal whether an email address exists.</p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-card login-card">
          <h2>{isSubmitted ? "Check your email" : "Request reset link"}</h2>
          {isSubmitted ? (
            <>
              <p>If an account exists, a reset link has been sent.</p>
              <Link className="auth-submit login-submit" href="/login">
                Back to login
              </Link>
            </>
          ) : (
            <form className="auth-form login-form" onSubmit={handleSubmit}>
              <label className="auth-field login-field">
                <span>Email</span>
                <input
                  className="auth-input login-input"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="recruiter@company.com"
                  required
                  type="email"
                  value={email}
                />
              </label>
              {error ? <div className="login-error">{error}</div> : null}
              <button className="auth-submit login-submit" disabled={isSubmitting} type="submit">
                {isSubmitting ? "Sending..." : "Send reset link"}
              </button>
              <Link className="hero-secondary login-submit" href="/login">
                Back to login
              </Link>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
