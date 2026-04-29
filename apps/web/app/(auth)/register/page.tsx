"use client";

import Link from "next/link";
import { useState } from "react";
import { registerAccount } from "@/lib/auth-api";

function getPasswordScore(password: string) {
  return [
    password.length >= 10,
    /[a-zA-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length;
}

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const passwordScore = getPasswordScore(password);

  if (registeredEmail) {
    return (
      <main className="auth-shell register-shell">
        <section className="auth-hero register-hero">
          <div className="register-hero-copy">
            <span className="auth-eyebrow">Almost there</span>
            <h1 className="auth-hero-title">Check your email to activate the workspace.</h1>
            <p>
              We created the organization and sent a verification link to {registeredEmail}. Sign
              in after verifying the address.
            </p>
          </div>
        </section>
        <section className="auth-panel">
          <div className="auth-card">
            <h2>Verification sent</h2>
            <p>Open the verification link, then return to login with your new credentials.</p>
            <Link className="auth-submit" href="/login">
              Back to login
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-shell register-shell">
      <section className="auth-hero register-hero">
        <div className="login-hero-top">
          <div className="auth-brand login-brand">
            {/* <div className="auth-brand-mark login-brand-mark">SA</div>
            <span>StackermeAI</span> */}
          </div>
          <span className="login-trust-pill">SOC-ready hiring workspace</span>
        </div>

        <div className="register-hero-copy">
          <span className="auth-eyebrow">Team setup</span>
          <h1 className="auth-hero-title">Create your AI recruiting workspace.</h1>
          <p>
            Set up your organization, invite recruiters, and start managing candidates from one
            secure dashboard.
          </p>
        </div>

        <div className="auth-highlights auth-feature-grid">
          <div className="auth-highlight auth-feature-card">
            <strong>Org shell</strong>
            <span>Organization context appears in the sidebar and header immediately.</span>
          </div>
          <div className="auth-highlight auth-feature-card">
            <strong>Recruiter-first</strong>
            <span>The left rail is tuned for jobs, candidates, applications, and interviews.</span>
          </div>
          <div className="auth-highlight auth-feature-card">
            <strong>Expandable</strong>
            <span>The same auth flow now unlocks protected recruiter APIs and stage updates.</span>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <h2>Create recruiter shell</h2>
          <p>Create an account, provision an organization, and land directly in the dashboard.</p>

          <form
            className="auth-form"
            onSubmit={async (event) => {
              event.preventDefault();
              setErrorMessage(null);

              if (password !== confirmPassword) {
                setErrorMessage("Passwords do not match.");
                return;
              }

              setIsSubmitting(true);

              try {
                const result = await registerAccount({
                  email,
                  password,
                  name,
                  organizationName,
                });
                setRegisteredEmail(result.user.email);
              } catch (error) {
                setErrorMessage(
                  error instanceof Error ? error.message : "We could not create your account.",
                );
              } finally {
                setIsSubmitting(false);
              }
            }}
          >
            <div className="auth-field">
              <label htmlFor="register-name">Recruiter name</label>
              <input
                className="auth-input"
                id="register-name"
                onChange={(event) => setName(event.target.value)}
                placeholder="Recruiter name"
                value={name}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-email">Work email</label>
              <input
                className="auth-input"
                id="register-email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="recruiter@company.com"
                type="email"
                value={email}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-password">Password</label>
              <div className="login-input-shell">
                <input
                  className="auth-input login-input"
                  id="register-password"
                  minLength={10}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Create a secure password"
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
              <div className="password-meter" aria-hidden="true">
                <span style={{ width: `${Math.max(1, passwordScore) * 25}%` }} />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="register-confirm-password">Confirm password</label>
              <input
                className="auth-input"
                id="register-confirm-password"
                minLength={10}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Repeat your password"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-organization">Organization</label>
              <input
                className="auth-input"
                id="register-organization"
                onChange={(event) => setOrganizationName(event.target.value)}
                placeholder="Acme Talent Team"
                value={organizationName}
              />
            </div>

            {errorMessage ? <div className="job-form-error">{errorMessage}</div> : null}

            <button className="auth-submit" disabled={isSubmitting} type="submit">
              {isSubmitting ? "Creating account..." : "Create dashboard account"}
            </button>
          </form>

          <div className="auth-card-footer">
            <div className="auth-helper">
              Passwords must be at least 10 characters and include both letters and numbers.
            </div>

            <div className="auth-link-row">
              <span>Already have a session?</span>
              <Link className="auth-link" href="/login">
                Back to login
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
