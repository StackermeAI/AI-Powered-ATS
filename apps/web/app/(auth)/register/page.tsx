"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAuthContext } from "@/components/shared/auth-provider";

export default function RegisterPage() {
  const { signIn } = useAuthContext();
  const router = useRouter();
  const [name, setName] = useState("Maya Carter");
  const [email, setEmail] = useState("maya@stackhire.demo");
  const [organizationName, setOrganizationName] = useState("StackHire Labs");

  return (
    <main className="auth-shell">
      <section className="auth-hero">
        <div className="auth-brand">
          <div className="auth-brand-mark">AI</div>
          <span>AI Powered ATS</span>
        </div>

        <div>
          <span className="auth-eyebrow">Team setup</span>
          <h1>Stand up the recruiter workspace before the full product arrives.</h1>
          <p>
            Registration currently creates a local shell session so design, navigation, and
            protected states are ready while backend flows continue to mature.
          </p>
        </div>

        <div className="auth-highlights">
          <div className="auth-highlight">
            <strong>Org shell</strong>
            <span>Organization context appears in the sidebar and header immediately.</span>
          </div>
          <div className="auth-highlight">
            <strong>Recruiter-first</strong>
            <span>The left rail is tuned for jobs, candidates, applications, and interviews.</span>
          </div>
          <div className="auth-highlight">
            <strong>Expandable</strong>
            <span>This is structured so live auth can replace the local session later.</span>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <h2>Create recruiter shell</h2>
          <p>Set up a local protected workspace and land directly in the dashboard.</p>

          <form
            className="auth-form"
            onSubmit={(event) => {
              event.preventDefault();
              signIn({ email, name, role: "RECRUITER", organizationName });
              router.push("/dashboard");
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
              <label htmlFor="register-organization">Organization</label>
              <input
                className="auth-input"
                id="register-organization"
                onChange={(event) => setOrganizationName(event.target.value)}
                value={organizationName}
              />
            </div>

            <button className="auth-submit" type="submit">
              Create dashboard shell
            </button>
          </form>

          <div className="auth-helper">
            The current register experience is a UI shell for protected navigation, not a live API
            registration flow yet.
          </div>

          <div className="auth-link-row">
            <span>Already have a session?</span>
            <Link className="auth-link" href="/login">
              Back to login
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
