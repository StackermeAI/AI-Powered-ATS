"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import {
  APPLICATION_RANKING_OPTIONS,
  APPLICATION_STATUSES,
  DEFAULT_APPLICATION_PIPELINE,
  formatApplicationScore,
  formatApplicationRelativeUpdate,
  formatScoreRecommendation,
  getApplicationRankingScore,
  sortApplicationsByRanking,
  type ApplicationRankingOption,
  type ApplicationStage,
  type ApplicationStatus,
} from "@/lib/applications";
import { useApplications } from "@/hooks/useApplications";

import { ApplicationStatusPill } from "./application-status-pill";

const allStatuses = ["ALL", ...APPLICATION_STATUSES] as const;
const applicationViews = ["pipeline", "ranking"] as const;

export function ApplicationsListPage() {
  const { applications, isLoading, updateApplicationStatus } = useApplications();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ApplicationStatus>("ALL");
  const [activeView, setActiveView] = useState<(typeof applicationViews)[number]>("pipeline");
  const [rankingMode, setRankingMode] = useState<ApplicationRankingOption>("hybrid");
  const [pendingStatuses, setPendingStatuses] = useState<Record<string, ApplicationStage>>({});
  const [busyApplicationId, setBusyApplicationId] = useState<string | null>(null);

  const selectedJobId = searchParams.get("jobId") ?? "ALL";
  const normalizedSearch = searchValue.trim().toLowerCase();

  const jobs = useMemo(() => {
    const jobMap = new Map<string, { id: string; title: string }>();

    for (const application of applications) {
      if (!jobMap.has(application.job.id)) {
        jobMap.set(application.job.id, { id: application.job.id, title: application.job.title });
      }
    }

    return [...jobMap.values()];
  }, [applications]);

  const filteredApplications = useMemo(
    () =>
      applications.filter((application) => {
        const matchesJob = selectedJobId === "ALL" || application.job.id === selectedJobId;
        const matchesStatus =
          statusFilter === "ALL" ? true : application.status === statusFilter;
        const matchesSearch =
          !normalizedSearch ||
          application.candidate.fullName.toLowerCase().includes(normalizedSearch) ||
          application.job.title.toLowerCase().includes(normalizedSearch) ||
          application.source?.toLowerCase().includes(normalizedSearch);

        return matchesJob && matchesStatus && matchesSearch;
      }),
    [applications, normalizedSearch, selectedJobId, statusFilter],
  );

  const groupedApplications = useMemo(() => {
    const groups = new Map<string, typeof filteredApplications>();

    for (const application of filteredApplications) {
      const existingApplications = groups.get(application.job.id) ?? [];
      groups.set(application.job.id, [...existingApplications, application]);
    }

    return [...groups.entries()].map(([jobId, groupApplications]) => ({
      jobId,
      job: groupApplications[0].job,
      applications: groupApplications,
    }));
  }, [filteredApplications]);

  const rankedApplications = useMemo(
    () => sortApplicationsByRanking(filteredApplications, rankingMode),
    [filteredApplications, rankingMode],
  );

  const screeningCount = applications.filter((application) => application.status === "SCREENING").length;
  const offerCount = applications.filter((application) => application.status === "OFFER").length;
  const terminalCount = applications.filter(
    (application) => application.status === "HIRED" || application.status === "REJECTED",
  ).length;
  const leadingApplication = rankedApplications[0] ?? null;

  function updateJobFilter(jobId: string) {
    const nextParams = new URLSearchParams(searchParams.toString());

    if (jobId === "ALL") {
      nextParams.delete("jobId");
    } else {
      nextParams.set("jobId", jobId);
    }

    const nextQuery = nextParams.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname);
  }

  async function handleStageUpdate(applicationId: string) {
    const application = applications.find((entry) => entry.id === applicationId);

    if (!application) {
      return;
    }

    const nextStage = pendingStatuses[applicationId] ?? application.status;

    setBusyApplicationId(applicationId);

    try {
      updateApplicationStatus(applicationId, nextStage);
    } finally {
      setBusyApplicationId(null);
    }
  }

  return (
    <div className="dashboard-page applications-page">
      <section className="hero-card">
        <div>
          <span className="section-badge">Applications</span>
          <h2>Run the pipeline without losing the candidate story</h2>
          <p>
            Track every linked candidate-to-job application, update stages from the recruiter
            shell, and filter down to a single role when a hiring team needs focus.
          </p>
          <div className="hero-actions">
            <Link className="hero-primary" href="/dashboard/jobs">
              Review jobs
            </Link>
            <Link className="hero-secondary" href="/dashboard/candidates">
              Browse candidates
            </Link>
          </div>
        </div>
        <aside className="hero-aside">
          <strong>Pipeline rhythm</strong>
          <ul>
            <li>Keep screening and interview movement visible from one page.</li>
            <li>Open an application detail view when the recruiter narrative matters.</li>
            <li>Filter by job to run role-specific standups from the same workspace.</li>
          </ul>
        </aside>
      </section>

      <section className="section-grid">
        <article className="metric-card">
          <h3>Screening</h3>
          <div className="metric-value">{screeningCount}</div>
          <div className="metric-trend">Active review</div>
          <p>Applications in screening often need recruiter follow-up or a manager nudge.</p>
        </article>

        <article className="metric-card">
          <h3>Offer stage</h3>
          <div className="metric-value">{offerCount}</div>
          <div className="metric-trend">Close watch</div>
          <p>Late-stage candidates stay visible so offers and closeout work do not drift.</p>
        </article>

        <article className="metric-card">
          <h3>Terminal states</h3>
          <div className="metric-value">{terminalCount}</div>
          <div className="metric-trend">Locked outcomes</div>
          <p>Hired and rejected applications stay explicit and cannot be moved again.</p>
        </article>
      </section>

      <section className="section-card">
        <div className="section-heading">
          <div>
            <h2>{activeView === "pipeline" ? "Applications view" : "Candidate ranking view"}</h2>
            <p>
              {activeView === "pipeline"
                ? "Search, filter, and review grouped application flow by job."
                : "See the strongest candidates first with recruiter-friendly AI signals kept in one ranked board."}
            </p>
          </div>
          <span className="section-badge">{filteredApplications.length} showing</span>
        </div>

        <div className="applications-toolbar">
          <label className="job-field">
            <span>Search applications</span>
            <input
              className="job-input"
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search by candidate, job, or source"
              value={searchValue}
            />
          </label>

          <label className="job-field applications-filter-field">
            <span>Status</span>
            <select
              className="job-select"
              onChange={(event) =>
                setStatusFilter(event.target.value as "ALL" | ApplicationStatus)
              }
              value={statusFilter}
            >
              {allStatuses.map((status) => (
                <option key={status} value={status}>
                  {status === "ALL" ? "All stages" : status.toLowerCase()}
                </option>
              ))}
            </select>
          </label>

          <label className="job-field applications-filter-field">
            <span>Job view</span>
            <select
              className="job-select"
              onChange={(event) => updateJobFilter(event.target.value)}
              value={selectedJobId}
            >
              <option value="ALL">All jobs</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </select>
          </label>

          <label className="job-field applications-filter-field">
            <span>Display</span>
            <select
              className="job-select"
              onChange={(event) =>
                setActiveView(event.target.value as (typeof applicationViews)[number])
              }
              value={activeView}
            >
              <option value="pipeline">Pipeline</option>
              <option value="ranking">Ranking</option>
            </select>
          </label>

          <label className="job-field applications-filter-field">
            <span>Rank by</span>
            <select
              className="job-select"
              onChange={(event) =>
                setRankingMode(event.target.value as ApplicationRankingOption)
              }
              value={rankingMode}
            >
              {APPLICATION_RANKING_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option === "updated"
                    ? "Recently updated"
                    : option === "score"
                      ? "AI score"
                      : option === "semantic"
                        ? "Semantic score"
                        : "Hybrid score"}
                </option>
              ))}
            </select>
          </label>
        </div>

        {selectedJobId !== "ALL" ? (
          <div className="applications-job-context">
            <span className="section-badge">Job-wise view</span>
            <button className="hero-secondary" onClick={() => updateJobFilter("ALL")} type="button">
              Clear job filter
            </button>
          </div>
        ) : null}

        {isLoading ? (
          <div className="jobs-empty-state">
            <h3>Loading applications</h3>
            <p>We&apos;re opening the local recruiter applications workspace now.</p>
          </div>
        ) : groupedApplications.length === 0 ? (
          <div className="jobs-empty-state">
            <h3>No applications match this view</h3>
            <p>Try another job filter or a broader search term.</p>
          </div>
        ) : activeView === "ranking" ? (
          <div className="application-ranking-shell">
            {leadingApplication ? (
              <article className="application-ranking-feature">
                <div>
                  <span className="section-badge">Top candidate</span>
                  <h3>{leadingApplication.candidate.fullName}</h3>
                  <p>
                    {leadingApplication.recruiterSummary ??
                      leadingApplication.recommendationSummary ??
                      "AI summary is still being generated for this application."}
                  </p>
                </div>
                <div className="application-score-grid">
                  <div className="application-score-card">
                    <span>AI score</span>
                    <strong>{formatApplicationScore(leadingApplication.score)}</strong>
                  </div>
                  <div className="application-score-card">
                    <span>Semantic</span>
                    <strong>{formatApplicationScore(leadingApplication.semanticScore)}</strong>
                  </div>
                  <div className="application-score-card">
                    <span>Hybrid</span>
                    <strong>{formatApplicationScore(leadingApplication.hybridScore)}</strong>
                  </div>
                </div>
              </article>
            ) : null}

            <div className="application-ranking-list">
              {rankedApplications.map((application, index) => {
                const rankingScore = getApplicationRankingScore(application, rankingMode);

                return (
                  <article className="application-ranking-card" key={application.id}>
                    <div className="application-ranking-card-top">
                      <div className="application-ranking-index">#{index + 1}</div>
                      <div>
                        <h3>{application.candidate.fullName}</h3>
                        <div className="application-card-meta">
                          <span>{application.job.title}</span>
                          <span>{application.source ?? "Source pending"}</span>
                          <span>{formatScoreRecommendation(application.scoreRecommendation)}</span>
                        </div>
                      </div>
                      <ApplicationStatusPill status={application.status} />
                    </div>

                    <div className="application-score-grid">
                      <div className="application-score-card">
                        <span>{rankingMode === "updated" ? "AI score" : `${rankingMode} rank`}</span>
                        <strong>{formatApplicationScore(rankingScore)}</strong>
                      </div>
                      <div className="application-score-card">
                        <span>AI score</span>
                        <strong>{formatApplicationScore(application.score)}</strong>
                      </div>
                      <div className="application-score-card">
                        <span>Hybrid</span>
                        <strong>{formatApplicationScore(application.hybridScore)}</strong>
                      </div>
                    </div>

                    <p className="candidate-headline">
                      {application.recruiterSummary ??
                        application.recommendationSummary ??
                        application.candidate.headline ??
                        "Recruiter summary has not been added for this candidate yet."}
                    </p>

                    <div className="application-insight-grid">
                      <div className="application-insight-card">
                        <span>Strengths</span>
                        <ul className="application-insight-list">
                          {(application.strengths.length > 0
                            ? application.strengths
                            : ["AI strengths will appear here once scoring is available."]
                          ).slice(0, 3).map((strength) => (
                            <li key={strength}>{strength}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="application-insight-card">
                        <span>Gaps</span>
                        <ul className="application-insight-list">
                          {(application.gaps.length > 0
                            ? application.gaps
                            : ["No major risk callouts are stored for this candidate yet."]
                          ).slice(0, 3).map((gap) => (
                            <li key={gap}>{gap}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="application-card-footer">
                      <span className="line-item-meta">
                        {formatApplicationRelativeUpdate(application.updatedAt)}
                      </span>
                      <div className="application-actions">
                        <Link
                          className="hero-secondary"
                          href={`/dashboard/candidates/${application.candidate.id}`}
                        >
                          Candidate
                        </Link>
                        <Link
                          className="hero-primary"
                          href={`/dashboard/applications/${application.id}`}
                        >
                          View AI review
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="applications-group-list">
            {groupedApplications.map((group) => (
              <article className="applications-group-card" key={group.jobId}>
                <div className="section-heading">
                  <div>
                    <h2>{group.job.title}</h2>
                    <p>
                      {group.applications.length} application
                      {group.applications.length === 1 ? "" : "s"} in this role view.
                    </p>
                  </div>
                  <Link className="hero-secondary" href={`/dashboard/jobs/${group.jobId}`}>
                    View job
                  </Link>
                </div>

                <div className="application-card-list">
                  {group.applications.map((application) => {
                    const selectedStage =
                      pendingStatuses[application.id] ?? application.status;
                    const isTerminal =
                      application.status === "HIRED" || application.status === "REJECTED";

                    return (
                      <article className="application-card" key={application.id}>
                        <div className="application-card-header">
                          <div>
                            <h3>{application.candidate.fullName}</h3>
                            <div className="application-card-meta">
                              <span>{application.candidate.email}</span>
                              <span>{application.source ?? "Source pending"}</span>
                              <span>{formatScoreRecommendation(application.scoreRecommendation)}</span>
                            </div>
                          </div>
                          <ApplicationStatusPill status={application.status} />
                        </div>

                        <div className="application-score-grid">
                          <div className="application-score-card">
                            <span>AI score</span>
                            <strong>{formatApplicationScore(application.score)}</strong>
                          </div>
                          <div className="application-score-card">
                            <span>Semantic</span>
                            <strong>{formatApplicationScore(application.semanticScore)}</strong>
                          </div>
                          <div className="application-score-card">
                            <span>Hybrid</span>
                            <strong>{formatApplicationScore(application.hybridScore)}</strong>
                          </div>
                        </div>

                        <p className="candidate-headline">
                          {application.recruiterSummary ??
                            application.recommendationSummary ??
                            application.candidate.headline ??
                            "Recruiter summary has not been added for this candidate yet."}
                        </p>

                        <div className="application-insight-grid">
                          <div className="application-insight-card">
                            <span>Strengths</span>
                            <ul className="application-insight-list">
                              {(application.strengths.length > 0
                                ? application.strengths
                                : ["AI strengths will appear here once scoring is available."]
                              ).slice(0, 2).map((strength) => (
                                <li key={strength}>{strength}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="application-insight-card">
                            <span>Gaps</span>
                            <ul className="application-insight-list">
                              {(application.gaps.length > 0
                                ? application.gaps
                                : ["No major risk callouts are stored for this candidate yet."]
                              ).slice(0, 2).map((gap) => (
                                <li key={gap}>{gap}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="application-card-footer">
                          <span className="line-item-meta">
                            {formatApplicationRelativeUpdate(application.updatedAt)}
                          </span>
                          <div className="application-actions">
                            <select
                              className="job-select application-stage-select"
                              disabled={isTerminal || busyApplicationId === application.id}
                              onChange={(event) =>
                                setPendingStatuses((current) => ({
                                  ...current,
                                  [application.id]: event.target.value as ApplicationStage,
                                }))
                              }
                              value={selectedStage}
                            >
                              {DEFAULT_APPLICATION_PIPELINE.map((stage) => (
                                <option key={stage.key} value={stage.key}>
                                  {stage.label}
                                </option>
                              ))}
                            </select>
                            <button
                              className="hero-secondary"
                              disabled={
                                isTerminal ||
                                busyApplicationId === application.id ||
                                selectedStage === application.status
                              }
                              onClick={() => handleStageUpdate(application.id)}
                              type="button"
                            >
                              {isTerminal
                                ? "Locked"
                                : busyApplicationId === application.id
                                  ? "Updating..."
                                  : "Update stage"}
                            </button>
                            <Link
                              className="hero-primary"
                              href={`/dashboard/applications/${application.id}`}
                            >
                              View details
                            </Link>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
