"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAuthContext } from "@/components/shared/auth-provider";
import { registerAccount } from "@/lib/auth-api";

export default function RegisterPage() {
  const { signIn } = useAuthContext();
  const router = useRouter();
  const [name, setName] = useState("Maya Carter");
  const [email, setEmail] = useState("maya@stackhire.demo");
  const [organizationName, setOrganizationName] = useState("StackHire Labs");
  const [password, setPassword] = useState("Recruiter123");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
              setIsSubmitting(true);

              try {
                const session = await registerAccount({
                  email,
                  password,
                  name,
                  organizationName,
                });
                signIn(session);
                router.push("/dashboard");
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
                value={name}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-email">Work email</label>
              <input
                className="auth-input"
                id="register-email"
                onChange={(event) => setEmail(event.target.value)}
                value={email}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-password">Password</label>
              <input
                className="auth-input"
                id="register-password"
                onChange={(event) => setPassword(event.target.value)}
                type="password"
                value={password}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-organization">Organization</label>
              <input
                className="auth-input"
                id="register-organization"
                onChange={(event) => setOrganizationName(event.target.value)}
                value={organizationName}
              />
            </div>

            {errorMessage ? <div className="job-form-error">{errorMessage}</div> : null}

            <button className="auth-submit" type="submit">
              {isSubmitting ? "Creating account..." : "Create dashboard account"}
            </button>
          </form>

          <div className="auth-card-footer">
            <div className="auth-helper">
              Passwords must be at least 8 characters and include both letters and numbers.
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
