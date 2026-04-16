"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { useAuthContext } from "@/components/shared/auth-provider";

export default function LoginPage() {
  const { signIn } = useAuthContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("maya@stackhire.demo");
  const [name, setName] = useState("Maya Carter");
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
            <span>Recruiter pages stay behind a local session gate.</span>
          </div>
          <div className="auth-highlight">
            <strong>Scoped</strong>
            <span>Navigation is tuned for recruiter workflows, not a generic admin menu.</span>
          </div>
          <div className="auth-highlight">
            <strong>Ready</strong>
            <span>The shell is prepared for the live API work you&apos;ve been landing phase by phase.</span>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <h2>Sign in</h2>
          <p>Start a local recruiter session and open the protected dashboard shell.</p>

          <form
            className="auth-form"
            onSubmit={(event) => {
              event.preventDefault();
              signIn({ email, name, role: "RECRUITER", organizationName: "StackHire Labs" });
              router.push(nextPath);
            }}
          >
            <div className="auth-field">
              <label htmlFor="login-name">Recruiter name</label>
              <input
                className="auth-input"
                id="login-name"
                onChange={(event) => setName(event.target.value)}
                value={name}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="login-email">Work email</label>
              <input
                className="auth-input"
                id="login-email"
                onChange={(event) => setEmail(event.target.value)}
                value={email}
              />
            </div>

            <button className="auth-submit" type="submit">
              Open recruiter dashboard
            </button>
          </form>

          <div className="auth-helper">
            This is a temporary local session shell until the real frontend auth integration is
            wired to the API.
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
