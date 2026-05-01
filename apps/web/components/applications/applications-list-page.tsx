"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type Dispatch, type DragEvent, type SetStateAction, useMemo, useState } from "react";
import { ActivityLogPanel } from "@/components/activity/activity-log-panel";
import { DashboardFilterBar } from "@/components/dashboard/dashboard-filter-bar";
import { NotesPanel } from "@/components/notes/notes-panel";
import { Badge, Button, Card, DataStateCard, PageHeader } from "@/components/shared";
import {
  DASHBOARD_DATE_RANGE_OPTIONS,
  formatDashboardDateRangeLabel,
  matchesDashboardDateRange,
  type DashboardDateRange,
} from "@/lib/dashboard-filters";
import {
  APPLICATION_RANKING_OPTIONS,
  APPLICATION_STATUSES,
  canTransitionApplicationStage,
  DEFAULT_APPLICATION_PIPELINE,
  formatApplicationScore,
  formatApplicationRelativeUpdate,
  formatApplicationStatus,
  formatRecruiterRating,
  formatScoreRecommendation,
  getAllowedApplicationStageTransitions,
  getApplicationRankingScore,
  isTerminalApplicationStatus,
  sortApplicationsByRanking,
  type ApplicationDetail,
  type ApplicationRankingOption,
  type ApplicationStage,
  type ApplicationStatus,
} from "@/lib/applications";
import { useApplications } from "@/hooks/useApplications";
import { ApplicationStatusPill } from "./application-status-pill";

const allStatuses = ["ALL", ...APPLICATION_STATUSES] as const;
const applicationViews = ["table", "pipeline", "ranking"] as const;
const applicationSortOptions = ["updated", "applied", "candidate", "job"] as const;
const applicationSavedViews = ["ALL", "NEEDS_REVIEW", "TOP_AI_MATCHES"] as const;

type ApplicationSortOption = (typeof applicationSortOptions)[number];
type ApplicationSavedView = (typeof applicationSavedViews)[number];

function compareStrings(left: string, right: string) {
  return left.localeCompare(right, undefined, { sensitivity: "base" });
}

function sortApplicationsForBoard(
  applications: ApplicationDetail[],
  sortMode: ApplicationSortOption,
) {
  return [...applications].sort((left, right) => {
    if (sortMode === "applied") {
      return new Date(right.appliedAt).getTime() - new Date(left.appliedAt).getTime();
    }

    if (sortMode === "candidate") {
      const byCandidate = compareStrings(left.candidate.fullName, right.candidate.fullName);

      if (byCandidate !== 0) {
        return byCandidate;
      }
    }

    if (sortMode === "job") {
      const byJob = compareStrings(left.job.title, right.job.title);

      if (byJob !== 0) {
        return byJob;
      }
    }

    return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
  });
}

export function ApplicationsListPage() {
  const { applications, error, isLoading, updateApplicationStatus } = useApplications();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ApplicationStatus>("ALL");
  const [dateRange, setDateRange] = useState<DashboardDateRange>("ALL");
  const [activeView, setActiveView] = useState<(typeof applicationViews)[number]>("table");
  const [sortMode, setSortMode] = useState<ApplicationSortOption>("updated");
  const [rankingMode, setRankingMode] = useState<ApplicationRankingOption>("hybrid");
  const [savedView, setSavedView] = useState<ApplicationSavedView>("ALL");
  const [pendingStatuses, setPendingStatuses] = useState<Record<string, ApplicationStage>>({});
  const [busyApplicationId, setBusyApplicationId] = useState<string | null>(null);
  const [draggingApplicationId, setDraggingApplicationId] = useState<string | null>(null);
  const [dropTargetStage, setDropTargetStage] = useState<ApplicationStage | null>(null);
  const [previewApplicationId, setPreviewApplicationId] = useState<string | null>(null);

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

  const matchingApplications = useMemo(
    () =>
      applications.filter((application) => {
        const matchesJob = selectedJobId === "ALL" || application.job.id === selectedJobId;
        const matchesStatus =
          statusFilter === "ALL" ? true : application.status === statusFilter;
        const matchesDateRange = matchesDashboardDateRange(application.appliedAt, dateRange);
        const applicationScore = application.hybridScore ?? application.score;
        const matchesSavedView =
          savedView === "ALL"
            ? true
            : savedView === "NEEDS_REVIEW"
              ? !isTerminalApplicationStatus(application.status) && application.recruiterRating === null
              : applicationScore !== null && applicationScore >= 80;
        const matchesSearch =
          !normalizedSearch ||
          application.candidate.fullName.toLowerCase().includes(normalizedSearch) ||
          application.candidate.email.toLowerCase().includes(normalizedSearch) ||
          application.job.title.toLowerCase().includes(normalizedSearch) ||
          application.source?.toLowerCase().includes(normalizedSearch) ||
          application.status.toLowerCase().includes(normalizedSearch) ||
          application.id.toLowerCase().includes(normalizedSearch);

        return matchesJob && matchesStatus && matchesDateRange && matchesSavedView && matchesSearch;
      }),
    [applications, dateRange, normalizedSearch, savedView, selectedJobId, statusFilter],
  );

  const filteredApplications = useMemo(
    () => sortApplicationsForBoard(matchingApplications, sortMode),
    [matchingApplications, sortMode],
  );

  const pipelineColumns = useMemo(
    () =>
      DEFAULT_APPLICATION_PIPELINE.map((stage) => ({
        ...stage,
        applications: filteredApplications.filter((application) => application.status === stage.key),
      })),
    [filteredApplications],
  );

  const rankedApplications = useMemo(
    () => sortApplicationsByRanking(matchingApplications, rankingMode),
    [matchingApplications, rankingMode],
  );

  const screeningCount = applications.filter((application) => application.status === "SCREENING").length;
  const offerCount = applications.filter((application) => application.status === "OFFER").length;
  const terminalCount = applications.filter(
    (application) => application.status === "HIRED" || application.status === "REJECTED",
  ).length;
  const leadingApplication = rankedApplications[0] ?? null;
  const needsReviewCount = matchingApplications.filter(
    (application) => !isTerminalApplicationStatus(application.status) && application.recruiterRating === null,
  ).length;
  const staleScreeningCount = matchingApplications.filter((application) => {
    const daysSinceUpdate =
      (Date.now() - new Date(application.updatedAt).getTime()) / (1000 * 60 * 60 * 24);

    return application.status === "SCREENING" && daysSinceUpdate >= 3;
  }).length;
  const highScoreCount = matchingApplications.filter((application) => {
    const score = application.hybridScore ?? application.score;

    return score !== null && score >= 80 && !isTerminalApplicationStatus(application.status);
  }).length;
  const nextBestActions = [
    needsReviewCount > 0
      ? {
          label: "Rate active applications",
          detail: `${needsReviewCount} active application${needsReviewCount === 1 ? "" : "s"} need recruiter ratings.`,
          action: () => setSavedView("NEEDS_REVIEW"),
        }
      : null,
    highScoreCount > 0
      ? {
          label: "Review top AI matches",
          detail: `${highScoreCount} strong match${highScoreCount === 1 ? "" : "es"} are ready for human review.`,
          action: () => {
            setSavedView("TOP_AI_MATCHES");
            setActiveView("ranking");
          },
        }
      : null,
    staleScreeningCount > 0
      ? {
          label: "Move stale screening",
          detail: `${staleScreeningCount} screening candidate${staleScreeningCount === 1 ? "" : "s"} have not moved in 3+ days.`,
          action: () => {
            setStatusFilter("SCREENING");
            setActiveView("pipeline");
          },
        }
      : null,
  ].filter((action): action is { label: string; detail: string; action: () => void } => Boolean(action));
  const draggingApplication = draggingApplicationId
    ? applications.find((application) => application.id === draggingApplicationId) ?? null
    : null;
  const previewApplication = previewApplicationId
    ? applications.find((application) => application.id === previewApplicationId) ?? null
    : null;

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

  function clearFilters() {
    setSearchValue("");
    setStatusFilter("ALL");
    setDateRange("ALL");
    setActiveView("table");
    setSortMode("updated");
    setRankingMode("hybrid");
    setSavedView("ALL");
    updateJobFilter("ALL");
  }

  const selectedJobTitle = jobs.find((job) => job.id === selectedJobId)?.title ?? selectedJobId;
  const activeFilters = [
    ...(savedView !== "ALL"
      ? [
          {
            key: "saved-view",
            label: savedView === "NEEDS_REVIEW" ? "View: Needs Review" : "View: Top AI Matches",
            onRemove: () => setSavedView("ALL"),
          },
        ]
      : []),
    ...(searchValue.trim()
      ? [{ key: "search", label: `Search: ${searchValue.trim()}`, onRemove: () => setSearchValue("") }]
      : []),
    ...(statusFilter !== "ALL"
      ? [
          {
            key: "stage",
            label: `Stage: ${formatApplicationStatus(statusFilter)}`,
            onRemove: () => setStatusFilter("ALL"),
          },
        ]
      : []),
    ...(dateRange !== "ALL"
      ? [
          {
            key: "date",
            label: `Applied: ${formatDashboardDateRangeLabel(dateRange)}`,
            onRemove: () => setDateRange("ALL"),
          },
        ]
      : []),
    ...(selectedJobId !== "ALL"
      ? [{ key: "job", label: `Job: ${selectedJobTitle}`, onRemove: () => updateJobFilter("ALL") }]
      : []),
    ...(activeView !== "table"
      ? [{ key: "display", label: `Display: ${activeView}`, onRemove: () => setActiveView("table") }]
      : []),
    ...(activeView === "pipeline" && sortMode !== "updated"
      ? [{ key: "sort", label: `Sort: ${sortMode}`, onRemove: () => setSortMode("updated") }]
      : []),
    ...(activeView !== "pipeline" && rankingMode !== "hybrid"
      ? [{ key: "ranking", label: `Rank: ${rankingMode}`, onRemove: () => setRankingMode("hybrid") }]
      : []),
  ];

  async function updateStage(applicationId: string, nextStage: ApplicationStage) {
    const application = applications.find((entry) => entry.id === applicationId);

    if (!application) {
      return;
    }

    if (application.status === nextStage) {
      return;
    }

    if (isTerminalApplicationStatus(application.status)) {
      return;
    }

    if (!canTransitionApplicationStage(application.status, nextStage)) {
      return;
    }

    setBusyApplicationId(applicationId);

    try {
      await updateApplicationStatus(applicationId, nextStage);
      setPendingStatuses((current) => ({
        ...current,
        [applicationId]: nextStage,
      }));
    } catch {
      // The hook already restores state and exposes the latest error message.
    } finally {
      setBusyApplicationId(null);
      setDraggingApplicationId(null);
      setDropTargetStage(null);
    }
  }

  function handleStageUpdate(applicationId: string) {
    const application = applications.find((entry) => entry.id === applicationId);

    if (!application) {
      return;
    }

    const nextStage = pendingStatuses[applicationId] ?? application.status;
    void updateStage(applicationId, nextStage);
  }

  function handleDragStart(event: DragEvent<HTMLElement>, applicationId: string) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", applicationId);
    setDraggingApplicationId(applicationId);
  }

  function handleDragEnd() {
    setDraggingApplicationId(null);
    setDropTargetStage(null);
  }

  function handleStageDrop(stage: ApplicationStage) {
    if (!draggingApplicationId) {
      return;
    }

    void updateStage(draggingApplicationId, stage);
  }

  return (
    <div className="dashboard-page applications-page">
      <Card as="section" className="workflow-card">
        <PageHeader
          actions={
          <div className="workflow-actions">
            <Button href="/dashboard/jobs">
              Jobs
            </Button>
            <Button href="/dashboard/candidates" variant="secondary">
              Candidates
            </Button>
          </div>
          }
          description={
            activeView === "ranking"
              ? "Ranked candidates with AI and recruiter signals."
              : activeView === "pipeline"
                ? "Stage columns with compact application cards."
                : "Scan applications by candidate, job, stage, scores, and recent activity."
          }
          eyebrow="Applications"
          title={
            activeView === "ranking"
              ? "Candidate ranking view"
              : activeView === "pipeline"
                ? "Applications board"
                : "Applications table"
          }
        />

        <div className="workflow-summary-pills" aria-label="Applications summary">
          <Badge className="summary-pill">
            <strong>{matchingApplications.length}</strong>
            <span>showing</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{screeningCount}</strong>
            <span>screening</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{offerCount}</strong>
            <span>offers</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{terminalCount}</strong>
            <span>closed</span>
          </Badge>
        </div>

        <DashboardFilterBar
          activeFilters={activeFilters}
          className="applications-toolbar"
          fields={[
            {
              type: "search",
              key: "search",
              label: "Search applications",
              placeholder: "Search by candidate, email, job, stage, source, or ID",
              value: searchValue,
              onChange: setSearchValue,
            },
            {
              type: "select",
              key: "date-range",
              label: "Date range",
              value: dateRange,
              onChange: (value) => setDateRange(value as DashboardDateRange),
              options: DASHBOARD_DATE_RANGE_OPTIONS.map((option) => ({
                label: formatDashboardDateRangeLabel(option),
                value: option,
              })),
            },
            {
              type: "select",
              key: "stage",
              label: "Stage",
              value: statusFilter,
              onChange: (value) => setStatusFilter(value as "ALL" | ApplicationStatus),
              options: allStatuses.map((status) => ({
                label: status === "ALL" ? "All stages" : formatApplicationStatus(status),
                value: status,
              })),
            },
            {
              type: "select",
              key: "job",
              label: "Job",
              value: selectedJobId,
              onChange: updateJobFilter,
              options: [
                { label: "All jobs", value: "ALL" },
                ...jobs.map((job) => ({
                  label: job.title,
                  value: job.id,
                })),
              ],
            },
            {
              type: "select",
              key: "display",
              label: "Display",
              value: activeView,
              onChange: (value) => setActiveView(value as (typeof applicationViews)[number]),
              options: [
                { label: "Table", value: "table" },
                { label: "Pipeline", value: "pipeline" },
                { label: "Ranking", value: "ranking" },
              ],
            },
            activeView === "pipeline"
              ? {
                  type: "select" as const,
                  key: "sort",
                  label: "Sort",
                  value: sortMode,
                  onChange: (value: string) => setSortMode(value as ApplicationSortOption),
                  options: [
                    { label: "Recently updated", value: "updated" },
                    { label: "Recently applied", value: "applied" },
                    { label: "Candidate name", value: "candidate" },
                    { label: "Job title", value: "job" },
                  ],
                }
              : {
                  type: "select" as const,
                  key: "ranking",
                  label: "Rank by",
                  value: rankingMode,
                  onChange: (value: string) => setRankingMode(value as ApplicationRankingOption),
                  options: APPLICATION_RANKING_OPTIONS.map((option) => ({
                    label:
                      option === "updated"
                        ? "Recently updated"
                        : option === "score"
                          ? "AI score"
                          : option === "semantic"
                            ? "Semantic score"
                            : "Hybrid score",
                    value: option,
                  })),
                },
          ]}
          onClearAll={clearFilters}
          resultCount={matchingApplications.length}
          resultLabel="applications"
          savedViews={[
            {
              key: "needs-review",
              label: "Needs Review",
              description: "Active applications without a recruiter rating.",
              isActive: savedView === "NEEDS_REVIEW",
              onSelect: () => setSavedView(savedView === "NEEDS_REVIEW" ? "ALL" : "NEEDS_REVIEW"),
            },
            {
              key: "top-ai-matches",
              label: "Top AI Matches",
              description: "Applications with AI or hybrid scores of 80 or higher.",
              isActive: savedView === "TOP_AI_MATCHES",
              onSelect: () => setSavedView(savedView === "TOP_AI_MATCHES" ? "ALL" : "TOP_AI_MATCHES"),
            },
          ]}
        />

        {nextBestActions.length > 0 ? (
          <div className="next-action-panel">
            <div>
              <Badge tone="info">Next best action</Badge>
              <h3>Focus the queue</h3>
              <p>Suggested actions from the current application set.</p>
            </div>
            <div className="next-action-list">
              {nextBestActions.map((action) => (
                <button className="next-action-item" key={action.label} onClick={action.action} type="button">
                  <strong>{action.label}</strong>
                  <span>{action.detail}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {selectedJobId !== "ALL" ? (
          <div className="applications-job-context">
            <Badge tone="info">Job-wise view</Badge>
            <Button onClick={() => updateJobFilter("ALL")} type="button" variant="secondary">
              Clear job filter
            </Button>
          </div>
        ) : null}

        {error ? (
          <DataStateCard
            description={error}
            title="Applications could not refresh"
            tone="danger"
          />
        ) : null}

        {isLoading ? (
          <DataStateCard
            description="Loading the current application list."
            title="Loading applications"
          />
        ) : filteredApplications.length === 0 ? (
          <DataStateCard
            actionLabel={activeFilters.length > 0 ? "Clear filters" : undefined}
            description={
              activeFilters.length > 0
                ? "Clear filters to return to the full applications list."
                : "Applications will appear here once candidates apply to published jobs."
            }
            onAction={activeFilters.length > 0 ? clearFilters : undefined}
            title="No applications match this view"
          />
        ) : activeView === "table" ? (
          <div className="workflow-table-shell">
            <table className="workflow-table">
              <thead>
                <tr>
                  <th scope="col">Candidate</th>
                  <th scope="col">Job</th>
                  <th scope="col">Stage</th>
                  <th scope="col">AI score</th>
                  <th scope="col">Recruiter rating</th>
                  <th scope="col">Updated</th>
                  <th scope="col">Preview</th>
                </tr>
              </thead>
              <tbody>
                {filteredApplications.map((application) => (
                  <tr key={application.id}>
                    <td>
                      <Link
                        className="table-primary-link"
                        href={`/dashboard/applications/${application.id}`}
                      >
                        {application.candidate.fullName}
                      </Link>
                      <span className="table-secondary-text">{application.candidate.email}</span>
                    </td>
                    <td>
                      <Link
                        className="table-secondary-link"
                        href={`/dashboard/jobs/${application.job.id}`}
                      >
                        {application.job.title}
                      </Link>
                    </td>
                    <td>
                      <ApplicationStatusPill status={application.status} />
                    </td>
                    <td>{formatApplicationScore(application.score)}</td>
                    <td>{formatRecruiterRating(application.recruiterRating)}</td>
                    <td>{formatApplicationRelativeUpdate(application.updatedAt)}</td>
                    <td>
                      <Button onClick={() => setPreviewApplicationId(application.id)} size="sm" type="button" variant="secondary">
                        Preview
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeView === "ranking" ? (
          <div className="application-ranking-shell">
            {leadingApplication ? (
              <article className="application-ranking-feature">
                <div>
                  <Badge tone="info">Top candidate</Badge>
                  <h3>{leadingApplication.candidate.fullName}</h3>
                  <p>
                    {leadingApplication.recruiterSummary ??
                      leadingApplication.recommendationSummary ??
                      "AI summary is still being generated for this application."}
                  </p>
                </div>
                <div className="application-score-grid">
                  <div className="application-score-card">
                    <span>Recruiter</span>
                    <strong>{formatRecruiterRating(leadingApplication.recruiterRating)}</strong>
                  </div>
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
                  <Card as="article" className="application-ranking-card" key={application.id}>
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
                        <span>Recruiter</span>
                        <strong>{formatRecruiterRating(application.recruiterRating)}</strong>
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

                    <div className="ai-explanation">
                      <strong>AI explanation</strong>
                      <span>
                        Score blends resume fit, semantic match, recruiter rating, and recent pipeline movement.
                      </span>
                    </div>

                    <p className="candidate-headline">
                      {application.recruiterEvaluationNotes ??
                        application.recruiterSummary ??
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
                        <Button
                          href={`/dashboard/candidates/${application.candidate.id}`}
                          variant="secondary"
                        >
                          Candidate
                        </Button>
                        <Button onClick={() => setPreviewApplicationId(application.id)} type="button">
                          Preview AI review
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="pipeline-board-shell">
            <div className="pipeline-board-hint">
              <strong>{draggingApplication ? `Moving ${draggingApplication.candidate.fullName}` : "Board mode"}</strong>
              <span>
                {draggingApplication
                  ? "Valid destination columns are highlighted while you drag."
                  : "Drag cards between columns or use the stage picker on each application card."}
              </span>
            </div>

            <div className="pipeline-board" role="list" aria-label="Application pipeline board">
              {pipelineColumns.map((column) => {
                const canAcceptDrop = draggingApplication
                  ? draggingApplication.status !== column.key
                    && canTransitionApplicationStage(draggingApplication.status, column.key)
                  : false;

                return (
                  <section
                    aria-label={`${column.label} applications`}
                    className={[
                      "pipeline-column",
                      canAcceptDrop && dropTargetStage === column.key ? "is-drop-target" : "",
                      draggingApplication && canAcceptDrop ? "can-accept-drop" : "",
                      draggingApplication && !canAcceptDrop ? "cannot-accept-drop" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    key={column.key}
                    onDragEnter={() => {
                      if (canAcceptDrop) {
                        setDropTargetStage(column.key);
                      }
                    }}
                    onDragLeave={() =>
                      setDropTargetStage((current) => (current === column.key ? null : current))
                    }
                    onDragOver={(event) => {
                      if (!canAcceptDrop) {
                        return;
                      }

                      event.preventDefault();

                      if (dropTargetStage !== column.key) {
                        setDropTargetStage(column.key);
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault();

                      if (!canAcceptDrop) {
                        return;
                      }

                      handleStageDrop(column.key);
                    }}
                  >
                    <header className="pipeline-column-header">
                      <div>
                        <Badge>{column.label}</Badge>
                        <h3>{column.applications.length} candidates</h3>
                      </div>
                      <span className="line-item-meta">
                        {column.terminal ? "Locked stage" : "Active stage"}
                      </span>
                    </header>

                    <div className="pipeline-column-body">
                      {column.applications.length === 0 ? (
                        <div className="pipeline-empty-card">
                          <strong>{formatApplicationStatus(column.key)}</strong>
                          <span>Drop an application here to move it into this stage.</span>
                        </div>
                      ) : (
                        column.applications.map((application) => (
                          <PipelineApplicationCard
                            application={application}
                            busyApplicationId={busyApplicationId}
                            draggingApplicationId={draggingApplicationId}
                            key={application.id}
                            onDragEnd={handleDragEnd}
                            onDragStart={handleDragStart}
                            onOpenDrawer={setPreviewApplicationId}
                            onStageChange={setPendingStatuses}
                            onStageCommit={handleStageUpdate}
                            pendingStage={pendingStatuses[application.id] ?? application.status}
                          />
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )}
        {previewApplication ? (
          <ApplicationPreviewDrawer
            application={previewApplication}
            busyApplicationId={busyApplicationId}
            onClose={() => setPreviewApplicationId(null)}
            onStageChange={setPendingStatuses}
            onStageCommit={handleStageUpdate}
            pendingStage={pendingStatuses[previewApplication.id] ?? previewApplication.status}
          />
        ) : null}
      </Card>
    </div>
  );
}

type PipelineApplicationCardProps = {
  application: ApplicationDetail;
  pendingStage: ApplicationStage;
  busyApplicationId: string | null;
  draggingApplicationId: string | null;
  onDragStart: (event: DragEvent<HTMLElement>, applicationId: string) => void;
  onDragEnd: () => void;
  onOpenDrawer: (applicationId: string) => void;
  onStageChange: Dispatch<SetStateAction<Record<string, ApplicationStage>>>;
  onStageCommit: (applicationId: string) => void;
};

function PipelineApplicationCard({
  application,
  pendingStage,
  busyApplicationId,
  draggingApplicationId,
  onDragStart,
  onDragEnd,
  onOpenDrawer,
  onStageChange,
  onStageCommit,
}: PipelineApplicationCardProps) {
  const isTerminal = isTerminalApplicationStatus(application.status);
  const isBusy = busyApplicationId === application.id;
  const isDragging = draggingApplicationId === application.id;
  const allowedStageTransitions = getAllowedApplicationStageTransitions(application.status);
  const canCommitStageChange =
    pendingStage !== application.status
    && canTransitionApplicationStage(application.status, pendingStage);
  const compactSummary =
    application.recruiterSummary ??
    application.recommendationSummary ??
    application.recruiterEvaluationNotes ??
    application.candidate.headline ??
    "No summary yet.";

  return (
    <article
      aria-grabbed={isDragging}
      className={["application-card", "pipeline-application-card", isDragging ? "is-dragging" : ""]
        .filter(Boolean)
        .join(" ")}
      draggable={!isTerminal && !isBusy}
      onDragEnd={onDragEnd}
      onDragStart={(event) => onDragStart(event, application.id)}
    >
      <div className="pipeline-card-score-row">
        <strong>{formatApplicationScore(application.hybridScore ?? application.score)}</strong>
        <ApplicationStatusPill status={application.status} />
      </div>
      <div className="ai-explanation ai-explanation-compact">
        <span>Hybrid score: AI fit plus recruiter signal.</span>
      </div>
      <div className="pipeline-card-main">
        <h3>{application.candidate.fullName}</h3>
        <span>{application.job.title}</span>
      </div>
      <p className="pipeline-card-summary">{compactSummary}</p>
      <div className="pipeline-card-meta-row">
        <span className="line-item-meta">{formatApplicationRelativeUpdate(application.updatedAt)}</span>
        <span className="line-item-meta">
          Recruiter {formatRecruiterRating(application.recruiterRating)}
        </span>
      </div>
      <div className="pipeline-card-actions">
        <Button onClick={() => onOpenDrawer(application.id)} size="sm" type="button" variant="secondary">
          Review
        </Button>
        <select
          aria-label={`Move ${application.candidate.fullName}`}
          className="job-select application-stage-select pipeline-card-stage-select"
          disabled={isTerminal || isBusy}
          onChange={(event) =>
            onStageChange((current) => ({
              ...current,
              [application.id]: event.target.value as ApplicationStage,
            }))
          }
          value={pendingStage}
        >
          {DEFAULT_APPLICATION_PIPELINE.map((stage) => (
            <option
              disabled={
                stage.key !== application.status
                && !allowedStageTransitions.includes(stage.key)
              }
              key={stage.key}
              value={stage.key}
            >
              {stage.label}
            </option>
          ))}
        </select>
        <Button
          disabled={isTerminal || isBusy || !canCommitStageChange}
          onClick={() => onStageCommit(application.id)}
          size="sm"
          type="button"
          variant="secondary"
        >
          {isTerminal ? "Locked" : isBusy ? "Moving..." : "Move"}
        </Button>
      </div>
    </article>
  );
}

type ApplicationPreviewDrawerProps = {
  application: ApplicationDetail;
  pendingStage: ApplicationStage;
  busyApplicationId: string | null;
  onClose: () => void;
  onStageChange: Dispatch<SetStateAction<Record<string, ApplicationStage>>>;
  onStageCommit: (applicationId: string) => void;
};

function ApplicationPreviewDrawer({
  application,
  pendingStage,
  busyApplicationId,
  onClose,
  onStageChange,
  onStageCommit,
}: ApplicationPreviewDrawerProps) {
  const isTerminal = isTerminalApplicationStatus(application.status);
  const isBusy = busyApplicationId === application.id;
  const allowedStageTransitions = getAllowedApplicationStageTransitions(application.status);
  const canCommitStageChange =
    pendingStage !== application.status
    && canTransitionApplicationStage(application.status, pendingStage);
  const summary =
    application.recruiterEvaluationNotes ??
    application.recruiterSummary ??
    application.recommendationSummary ??
    application.candidate.headline ??
    "Recruiter summary has not been added for this candidate yet.";

  return (
    <aside className="application-pipeline-drawer" aria-label="Application review drawer">
      <div className="drawer-header">
        <div>
          <Badge tone="info">Pipeline review</Badge>
          <h3>{application.candidate.fullName}</h3>
          <p>{application.job.title}</p>
        </div>
        <Button onClick={onClose} size="sm" type="button" variant="secondary">
          Close
        </Button>
      </div>

      <div className="application-score-grid pipeline-drawer-score-grid">
        <div className="application-score-card">
          <span>AI score</span>
          <strong>{formatApplicationScore(application.score)}</strong>
        </div>
        <div className="application-score-card">
          <span>Hybrid</span>
          <strong>{formatApplicationScore(application.hybridScore)}</strong>
        </div>
        <div className="application-score-card">
          <span>Recruiter</span>
          <strong>{formatRecruiterRating(application.recruiterRating)}</strong>
        </div>
      </div>

      <div className="ai-explanation">
        <strong>Why this score</strong>
        <span>
          Hybrid score uses AI match quality, semantic resume fit, recruiter rating, and the latest stage activity.
        </span>
      </div>

      <div className="drawer-section">
        <span>Summary</span>
        <p>{summary}</p>
      </div>

      <div className="application-insight-grid pipeline-drawer-insights">
        <div className="application-insight-card">
          <span>Strengths</span>
          <ul className="application-insight-list">
            {(application.strengths.length > 0
              ? application.strengths
              : ["AI strengths will appear here once scoring is available."]
            ).slice(0, 4).map((strength) => (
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
            ).slice(0, 4).map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="drawer-section">
        <span>Recommendation</span>
        <p>{formatScoreRecommendation(application.scoreRecommendation)}</p>
      </div>

      <div className="drawer-actions">
        <select
          className="job-select application-stage-select"
          disabled={isTerminal || isBusy}
          onChange={(event) =>
            onStageChange((current) => ({
              ...current,
              [application.id]: event.target.value as ApplicationStage,
            }))
          }
          value={pendingStage}
        >
          {DEFAULT_APPLICATION_PIPELINE.map((stage) => (
            <option
              disabled={
                stage.key !== application.status
                && !allowedStageTransitions.includes(stage.key)
              }
              key={stage.key}
              value={stage.key}
            >
              {stage.label}
            </option>
          ))}
        </select>
        <Button
          disabled={isTerminal || isBusy || !canCommitStageChange}
          onClick={() => onStageCommit(application.id)}
          type="button"
          variant="secondary"
        >
          {isTerminal ? "Locked" : isBusy ? "Moving..." : "Move stage"}
        </Button>
        <Button href={`/dashboard/applications/${application.id}`}>
          Full detail
        </Button>
      </div>
      <NotesPanel applicationId={application.id} candidateId={application.candidate.id} />
      <ActivityLogPanel applicationId={application.id} candidateId={application.candidate.id} />
    </aside>
  );
}
