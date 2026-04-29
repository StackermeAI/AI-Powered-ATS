"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { checkOrganizationSlugAvailability, registerAccount } from "@/lib/auth-api";

function getPasswordScore(password: string) {
  return [
    password.length >= 10,
    /[a-zA-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length;
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getEmailDomain(email: string) {
  const domain = email.split("@")[1]?.trim().toLowerCase();

  return domain && domain.includes(".") ? domain : null;
}

const personalEmailDomains = new Set(["gmail.com", "yahoo.com", "outlook.com", "hotmail.com"]);

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [organizationSlug, setOrganizationSlug] = useState("");
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [slugStatus, setSlugStatus] = useState<{
    available: boolean;
    reserved: boolean;
    slug: string;
    suggestion: string;
  } | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [registrationResult, setRegistrationResult] =
    useState<Awaited<ReturnType<typeof registerAccount>> | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const passwordScore = getPasswordScore(password);
  const emailDomain = getEmailDomain(email);
  const suggestedOrganizationName = useMemo(() => {
    if (!emailDomain || personalEmailDomains.has(emailDomain)) {
      return null;
    }

    const [domainName] = emailDomain.split(".");

    return domainName
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }, [emailDomain]);

  useEffect(() => {
    if (isSlugManuallyEdited) {
      return;
    }

    setOrganizationSlug(slugify(organizationName));
  }, [isSlugManuallyEdited, organizationName]);

  useEffect(() => {
    if (organizationSlug.length < 2) {
      setSlugStatus(null);
      return;
    }

    let isActive = true;
    const timeout = window.setTimeout(() => {
      void checkOrganizationSlugAvailability(organizationSlug)
        .then((result) => {
          if (isActive) {
            setSlugStatus(result);
          }
        })
        .catch(() => {
          if (isActive) {
            setSlugStatus(null);
          }
        });
    }, 350);

    return () => {
      isActive = false;
      window.clearTimeout(timeout);
    };
  }, [organizationSlug]);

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
            {registrationResult ? (
              <div className="auth-helper">
                Workspace URL: {registrationResult.organization.slug}. Trial status:{" "}
                {registrationResult.subscription.status.toLowerCase()}.
              </div>
            ) : null}
            {registrationResult ? (
              <div className="auth-checklist">
                {registrationResult.onboarding.map((item) => (
                  <span key={item.id}>{item.label}</span>
                ))}
              </div>
            ) : null}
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
                  organizationSlug,
                });
                setRegistrationResult(result);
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
              {suggestedOrganizationName && !organizationName ? (
                <button
                  className="auth-inline-action"
                  onClick={() => setOrganizationName(suggestedOrganizationName)}
                  type="button"
                >
                  Use {suggestedOrganizationName}
                </button>
              ) : null}
              {emailDomain && personalEmailDomains.has(emailDomain) ? (
                <div className="auth-helper">Use a work email when possible so teammates can recognize the workspace.</div>
              ) : null}
            </div>

            <div className="auth-field">
              <label htmlFor="register-organization-slug">Workspace URL</label>
              <input
                className="auth-input"
                id="register-organization-slug"
                onChange={(event) => {
                  setIsSlugManuallyEdited(true);
                  setOrganizationSlug(slugify(event.target.value));
                }}
                placeholder="acme-talent-team"
                value={organizationSlug}
              />
              {slugStatus ? (
                <div className={slugStatus.available ? "auth-helper" : "login-error"}>
                  {slugStatus.available
                    ? `Workspace URL available: ${slugStatus.slug}`
                    : `That URL is unavailable. Try ${slugStatus.suggestion}.`}
                </div>
              ) : null}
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
