"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useMemo, useState } from "react";
import { acceptOrganizationInvitation } from "@/lib/organization-management";

function AcceptInvitationPageContent() {
  const searchParams = useSearchParams();
  const token = useMemo(() => searchParams.get("token") ?? "", [searchParams]);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [acceptedEmail, setAcceptedEmail] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await acceptOrganizationInvitation({
        name,
        password,
        token,
      });

      setAcceptedEmail(result.member.email);
    } catch (acceptError) {
      setError(acceptError instanceof Error ? acceptError.message : "Invitation could not be accepted");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-shell login-shell">
      <section className="auth-hero login-hero">
        <div className="login-hero-copy">
          <span className="auth-eyebrow">Team invitation</span>
          <h1>Join your recruiting workspace</h1>
          <p>Create your account from the invitation link, then sign in to collaborate with your hiring team.</p>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card login-card">
          {acceptedEmail ? (
            <>
              <div className="login-card-heading">
                <h2>Invitation accepted</h2>
                <p>{acceptedEmail} can now sign in to the dashboard.</p>
              </div>
              <Link className="auth-submit login-submit" href="/login">
                Go to login
              </Link>
            </>
          ) : (
            <>
              <div className="login-card-heading">
                <h2>Accept invitation</h2>
                <p>Use your name and a secure password to activate this team seat.</p>
              </div>
              {!token ? (
                <div className="login-error">This invitation link is missing a token.</div>
              ) : null}
              <form className="auth-form login-form" onSubmit={handleSubmit}>
                <label className="auth-field login-field">
                  <span>Name</span>
                  <input
                    className="auth-input login-input"
                    minLength={2}
                    onChange={(event) => setName(event.target.value)}
                    required
                    type="text"
                    value={name}
                  />
                </label>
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
                  {isSubmitting ? "Accepting..." : "Accept invitation"}
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={null}>
      <AcceptInvitationPageContent />
    </Suspense>
  );
}
