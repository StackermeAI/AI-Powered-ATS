"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import {
  formatCandidateDate,
  formatCandidateRelativeUpdate,
} from "@/lib/candidates";
import { useCandidates } from "@/hooks/useCandidates";

export function CandidatesListPage() {
  const { candidates, isLoading } = useCandidates();
  const [searchValue, setSearchValue] = useState("");

  const normalizedSearch = searchValue.trim().toLowerCase();

  const filteredCandidates = useMemo(
    () =>
      candidates.filter((candidate) => {
        if (!normalizedSearch) {
          return true;
        }

        return (
          candidate.fullName.toLowerCase().includes(normalizedSearch) ||
          candidate.email.toLowerCase().includes(normalizedSearch) ||
          candidate.headline?.toLowerCase().includes(normalizedSearch)
        );
      }),
    [candidates, normalizedSearch],
  );

  const candidatesWithResumes = candidates.filter((candidate) => candidate.resumes?.length).length;
  const freshProfiles = candidates.filter((candidate) => {
    const hoursSinceUpdate = (Date.now() - new Date(candidate.updatedAt).getTime()) / (1000 * 60 * 60);
    return hoursSinceUpdate <= 72;
  }).length;
  const uniqueEmailDomains = new Set(
    candidates.map((candidate) => candidate.email.split("@")[1]).filter(Boolean),
  ).size;

  return (
    <div className="dashboard-page candidates-page">
      <section className="hero-card">
        <div>
          <span className="section-badge">Candidates</span>
          <h2>Keep candidate profiles readable and close to action</h2>
          <p>
            Review the full profile slate, search quickly across names and signals, and open a
            focused detail view without losing recruiter context.
          </p>
          <div className="hero-actions">
            <Link className="hero-primary" href="/dashboard/jobs">
              Jump to jobs
            </Link>
            <Link className="hero-secondary" href="/dashboard/applications">
              Review applications
            </Link>
          </div>
        </div>
        <aside className="hero-aside">
          <strong>Candidate desk rhythm</strong>
          <ul>
            <li>Keep recent profiles visible so strong talent does not cool off.</li>
            <li>Use the detail page for the full profile and resume context.</li>
            <li>Stay inside the protected shell while moving between candidates and jobs.</li>
          </ul>
        </aside>
      </section>

      <section className="section-grid">
        <article className="metric-card">
          <h3>Total profiles</h3>
          <div className="metric-value">{candidates.length}</div>
          <div className="metric-trend">{freshProfiles} fresh</div>
          <p>Candidate volume stays visible so recruiter follow-up remains intentional.</p>
        </article>

        <article className="metric-card">
          <h3>Resume coverage</h3>
          <div className="metric-value">{candidatesWithResumes}</div>
          <div className="metric-trend">Profiles attached</div>
          <p>Resume attachment is a fast signal that the candidate profile is review-ready.</p>
        </article>

        <article className="metric-card">
          <h3>Email spread</h3>
          <div className="metric-value">{uniqueEmailDomains}</div>
          <div className="metric-trend">Source mix</div>
          <p>Domain variety gives a quick feel for referral, inbound, and sourced candidate mix.</p>
        </article>
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>Candidate slate</h2>
            <p>Search by name, email, or headline and open the full profile from here.</p>
          </div>
          <span className="section-badge">{filteredCandidates.length} showing</span>
        </div>

        <label className="candidate-search">
          <span>Search candidates</span>
          <input
            className="job-input"
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder="Search by name, email, or profile headline"
            value={searchValue}
          />
        </label>

        {isLoading ? (
          <div className="jobs-empty-state">
            <h3>Loading candidates</h3>
            <p>We&apos;re opening the local recruiter candidate workspace now.</p>
          </div>
        ) : filteredCandidates.length === 0 ? (
          <div className="jobs-empty-state">
            <h3>No candidates match this view</h3>
            <p>Try a broader search term to bring more candidate profiles into view.</p>
          </div>
        ) : (
          <div className="candidate-list">
            {filteredCandidates.map((candidate) => (
              <article className="candidate-card" key={candidate.id}>
                <div className="candidate-card-top">
                  <div>
                    <h3>{candidate.fullName}</h3>
                    <p className="candidate-headline">
                      {candidate.headline ?? "Candidate profile is waiting on a headline summary."}
                    </p>
                  </div>
                  <span className="section-badge">
                    {candidate.resumes?.length ? `${candidate.resumes.length} resume` : "Profile only"}
                  </span>
                </div>

                <div className="candidate-card-contact">
                  <span>{candidate.email}</span>
                  <span>{candidate.phone ?? "Phone pending"}</span>
                  <span>Added {formatCandidateDate(candidate.createdAt)}</span>
                </div>

                <div className="candidate-card-footer">
                  <span className="line-item-meta">
                    {formatCandidateRelativeUpdate(candidate.updatedAt)}
                  </span>
                  <Link className="hero-primary" href={`/dashboard/candidates/${candidate.id}`}>
                    View profile
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
