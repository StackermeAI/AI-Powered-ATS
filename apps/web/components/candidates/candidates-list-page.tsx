"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ActivityLogPanel } from "@/components/activity/activity-log-panel";
import { DashboardFilterBar } from "@/components/dashboard/dashboard-filter-bar";
import { NotesPanel } from "@/components/notes/notes-panel";
import { Badge, Button, Card, PageHeader } from "@/components/shared";
import { DataStateCard } from "@/components/shared/data-state-card";
import { SkeletonBlock } from "@/components/shared/skeleton-block";
import { useAuth } from "@/hooks/useAuth";
import { useApplications } from "@/hooks/useApplications";
import { useCandidateSearch } from "@/hooks/useCandidateSearch";
import { useCandidates } from "@/hooks/useCandidates";
import {
  APPLICATION_STATUSES,
  formatApplicationScore,
  formatApplicationStatus,
  type ApplicationDetail,
  type ApplicationStatus,
} from "@/lib/applications";
import {
  DASHBOARD_DATE_RANGE_OPTIONS,
  formatDashboardDateRangeLabel,
  matchesDashboardDateRange,
  type DashboardDateRange,
} from "@/lib/dashboard-filters";
import {
  formatCandidateDate,
  formatCandidateRelativeUpdate,
} from "@/lib/candidates";
import type { CandidateSearchResult } from "@/hooks/useCandidateSearch";

const candidateStageFilterOptions = ["ALL", ...APPLICATION_STATUSES] as const;
const candidateSortOptions = ["updated", "newest", "name", "applications"] as const;
const candidateDisplayOptions = ["table", "cards"] as const;
const candidateSavedViews = ["ALL", "NEEDS_REVIEW", "TOP_AI_MATCHES"] as const;

type CandidateSortOption = (typeof candidateSortOptions)[number];
type CandidateDisplayOption = (typeof candidateDisplayOptions)[number];
type CandidateSavedView = (typeof candidateSavedViews)[number];

function compareStrings(left: string, right: string) {
  return left.localeCompare(right, undefined, { sensitivity: "base" });
}

function sortCandidatesForList(
  candidates: Array<ReturnType<typeof useCandidates>["candidates"][number] | CandidateSearchResult>,
  applicationsByCandidateId: Map<string, ApplicationDetail[]>,
  sortMode: CandidateSortOption,
) {
  return [...candidates].sort((left, right) => {
    if (sortMode === "newest") {
      return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    }

    if (sortMode === "name") {
      const byName = compareStrings(left.fullName, right.fullName);

      if (byName !== 0) {
        return byName;
      }
    }

    if (sortMode === "applications") {
      const leftCount = applicationsByCandidateId.get(left.id)?.length ?? 0;
      const rightCount = applicationsByCandidateId.get(right.id)?.length ?? 0;

      if (rightCount !== leftCount) {
        return rightCount - leftCount;
      }
    }

    return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
  });
}

function isCandidateSearchResult(
  candidate: ReturnType<typeof useCandidates>["candidates"][number] | CandidateSearchResult,
): candidate is CandidateSearchResult {
  return typeof candidate === "object" && candidate !== null && "search" in candidate;
}

export function CandidatesListPage() {
  const { accessToken } = useAuth();
  const { candidates, isLoading } = useCandidates();
  const { applications, isLoading: areApplicationsLoading } = useApplications();
  const [searchValue, setSearchValue] = useState("");
  const [skillsValue, setSkillsValue] = useState("");
  const [semanticSearchEnabled, setSemanticSearchEnabled] = useState(false);
  const [dateRange, setDateRange] = useState<DashboardDateRange>("ALL");
  const [stageFilter, setStageFilter] = useState<"ALL" | ApplicationStatus>("ALL");
  const [selectedJobId, setSelectedJobId] = useState("ALL");
  const [sortMode, setSortMode] = useState<CandidateSortOption>("updated");
  const [displayMode, setDisplayMode] = useState<CandidateDisplayOption>("table");
  const [savedView, setSavedView] = useState<CandidateSavedView>("ALL");
  const [previewCandidateId, setPreviewCandidateId] = useState<string | null>(null);
  const [comparisonCandidateIds, setComparisonCandidateIds] = useState<string[]>([]);

  const normalizedSearch = searchValue.trim().toLowerCase();
  const skillTerms = useMemo(
    () =>
      skillsValue
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length >= 2),
    [skillsValue],
  );
  const {
    results: candidateSearchResults,
    isLoading: isSearchLoading,
    error: candidateSearchError,
    shouldSearch,
    retry: retryCandidateSearch,
  } = useCandidateSearch(accessToken, {
    query: searchValue,
    skills: skillTerms,
    semantic: semanticSearchEnabled,
    limit: 25,
  });
  const applicationsByCandidateId = useMemo(() => {
    const nextMap = new Map<string, ApplicationDetail[]>();

    for (const application of applications) {
      const currentApplications = nextMap.get(application.candidate.id) ?? [];
      currentApplications.push(application);
      nextMap.set(application.candidate.id, currentApplications);
    }

    for (const [candidateId, candidateApplications] of nextMap.entries()) {
      nextMap.set(
        candidateId,
        [...candidateApplications].sort(
          (left, right) =>
            new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
        ),
      );
    }

    return nextMap;
  }, [applications]);

  const jobOptions = useMemo(() => {
    const nextJobs = new Map<string, { id: string; title: string }>();

    for (const application of applications) {
      if (!nextJobs.has(application.job.id)) {
        nextJobs.set(application.job.id, {
          id: application.job.id,
          title: application.job.title,
        });
      }
    }

    return [...nextJobs.values()].sort((left, right) => compareStrings(left.title, right.title));
  }, [applications]);

  const filteredCandidates = useMemo(() => {
    const candidatePool = shouldSearch ? candidateSearchResults : candidates;
    const matchingCandidates = candidatePool.filter((candidate) => {
      const linkedApplications = applicationsByCandidateId.get(candidate.id) ?? [];
      const matchesStage =
        stageFilter === "ALL"
          ? true
          : linkedApplications.some((application) => application.status === stageFilter);
      const matchesDateRange = matchesDashboardDateRange(candidate.updatedAt, dateRange);
      const matchesJob =
        selectedJobId === "ALL"
          ? true
          : linkedApplications.some((application) => application.job.id === selectedJobId);
      const latestApplication = linkedApplications[0] ?? null;
      const candidateScore = latestApplication?.hybridScore ?? latestApplication?.score ?? null;
      const matchesSavedView =
        savedView === "ALL"
          ? true
          : savedView === "NEEDS_REVIEW"
            ? !candidate.currentResume || linkedApplications.length === 0
            : candidateScore !== null && candidateScore >= 80;
      const searchTokens = shouldSearch
        ? ""
        : [
            candidate.fullName,
            candidate.email,
            candidate.phone ?? "",
            candidate.headline ?? "",
            ...linkedApplications.flatMap((application) => [
              application.job.title,
              application.source ?? "",
              application.status,
              application.candidate.email,
            ]),
          ]
            .join(" ")
            .toLowerCase();
      const matchesSearch = shouldSearch ? true : !normalizedSearch || searchTokens.includes(normalizedSearch);

      return matchesSearch && matchesStage && matchesDateRange && matchesJob && matchesSavedView;
    });

    return sortCandidatesForList(matchingCandidates, applicationsByCandidateId, sortMode);
  }, [
    applicationsByCandidateId,
    candidates,
    candidateSearchResults,
    dateRange,
    normalizedSearch,
    selectedJobId,
    savedView,
    sortMode,
    stageFilter,
    shouldSearch,
  ]);

  const candidatesWithResumes = candidates.filter((candidate) => candidate.resumes?.length).length;
  const freshProfiles = candidates.filter((candidate) => {
    const hoursSinceUpdate =
      (Date.now() - new Date(candidate.updatedAt).getTime()) / (1000 * 60 * 60);
    return hoursSinceUpdate <= 72;
  }).length;
  const uniqueEmailDomains = new Set(
    candidates.map((candidate) => candidate.email.split("@")[1]).filter(Boolean),
  ).size;
  const profilesMissingResume = filteredCandidates.filter((candidate) => !candidate.currentResume).length;
  const candidatesWithoutApplications = filteredCandidates.filter(
    (candidate) => (applicationsByCandidateId.get(candidate.id)?.length ?? 0) === 0,
  ).length;
  const highFitCandidates = filteredCandidates.filter((candidate) => {
    const latestApplication = applicationsByCandidateId.get(candidate.id)?.[0] ?? null;
    const score = latestApplication?.hybridScore ?? latestApplication?.score ?? null;

    return score !== null && score >= 80;
  }).length;
  const nextBestActions = [
    profilesMissingResume > 0
      ? {
          label: "Request resumes",
          detail: `${profilesMissingResume} visible profile${profilesMissingResume === 1 ? "" : "s"} need a current resume.`,
          action: () => setSavedView("NEEDS_REVIEW"),
        }
      : null,
    highFitCandidates > 0
      ? {
          label: "Review top matches",
          detail: `${highFitCandidates} candidate${highFitCandidates === 1 ? "" : "s"} have strong AI match scores.`,
          action: () => setSavedView("TOP_AI_MATCHES"),
        }
      : null,
    candidatesWithoutApplications > 0
      ? {
          label: "Link candidates to jobs",
          detail: `${candidatesWithoutApplications} visible profile${candidatesWithoutApplications === 1 ? "" : "s"} have no linked applications.`,
          action: () => setSortMode("applications"),
        }
      : null,
  ].filter((action): action is { label: string; detail: string; action: () => void } => Boolean(action));
  const previewCandidate = previewCandidateId
    ? filteredCandidates.find((candidate) => candidate.id === previewCandidateId)
      ?? candidates.find((candidate) => candidate.id === previewCandidateId)
      ?? candidateSearchResults.find((candidate) => candidate.id === previewCandidateId)
      ?? null
    : null;
  const comparisonCandidates = comparisonCandidateIds
    .map(
      (candidateId) =>
        filteredCandidates.find((candidate) => candidate.id === candidateId)
        ?? candidates.find((candidate) => candidate.id === candidateId)
        ?? candidateSearchResults.find((candidate) => candidate.id === candidateId)
        ?? null,
    )
    .filter((candidate): candidate is NonNullable<typeof candidate> => Boolean(candidate));

  function toggleComparisonCandidate(candidateId: string) {
    setComparisonCandidateIds((currentIds) => {
      if (currentIds.includes(candidateId)) {
        return currentIds.filter((currentId) => currentId !== candidateId);
      }

      return [...currentIds, candidateId].slice(-3);
    });
  }

  function clearFilters() {
    setSearchValue("");
    setSkillsValue("");
    setSemanticSearchEnabled(false);
    setDateRange("ALL");
    setStageFilter("ALL");
    setSelectedJobId("ALL");
    setSortMode("updated");
    setSavedView("ALL");
  }

  const selectedJobTitle = jobOptions.find((job) => job.id === selectedJobId)?.title ?? selectedJobId;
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
    ...(skillsValue.trim()
      ? [{ key: "skills", label: `Skills: ${skillsValue.trim()}`, onRemove: () => setSkillsValue("") }]
      : []),
    ...(semanticSearchEnabled
      ? [{ key: "semantic", label: "Semantic assist", onRemove: () => setSemanticSearchEnabled(false) }]
      : []),
    ...(dateRange !== "ALL"
      ? [
          {
            key: "date",
            label: `Updated: ${formatDashboardDateRangeLabel(dateRange)}`,
            onRemove: () => setDateRange("ALL"),
          },
        ]
      : []),
    ...(stageFilter !== "ALL"
      ? [
          {
            key: "stage",
            label: `Stage: ${formatApplicationStatus(stageFilter)}`,
            onRemove: () => setStageFilter("ALL"),
          },
        ]
      : []),
    ...(selectedJobId !== "ALL"
      ? [{ key: "job", label: `Job: ${selectedJobTitle}`, onRemove: () => setSelectedJobId("ALL") }]
      : []),
    ...(sortMode !== "updated"
      ? [{ key: "sort", label: `Sort: ${sortMode}`, onRemove: () => setSortMode("updated") }]
      : []),
  ];

  return (
    <div className="dashboard-page candidates-page">
      <Card as="section" className="workflow-card">
        <PageHeader
          actions={
          <div className="workflow-actions">
            <Button href="/dashboard/applications">
              Applications
            </Button>
            <Button href="/dashboard/jobs" variant="secondary">
              Jobs
            </Button>
          </div>
          }
          description="Profiles, resumes, linked stages, and recent updates."
          eyebrow="Candidates"
          title="Candidate slate"
        />

        <div className="workflow-summary-pills" aria-label="Candidates summary">
          <Badge className="summary-pill">
            <strong>{filteredCandidates.length}</strong>
            <span>showing</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{candidates.length}</strong>
            <span>profiles</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{freshProfiles}</strong>
            <span>fresh</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{candidatesWithResumes}</strong>
            <span>with resumes</span>
          </Badge>
          <Badge className="summary-pill">
            <strong>{uniqueEmailDomains}</strong>
            <span>domains</span>
          </Badge>
        </div>

        <DashboardFilterBar
          activeFilters={activeFilters}
          className="candidate-toolbar"
          fields={[
            {
              type: "search",
              key: "search",
              label: "Search candidates",
              placeholder: "Search by candidate name, email, job, source, or stage",
              value: searchValue,
              onChange: setSearchValue,
            },
            {
              type: "search",
              key: "skills",
              label: "Skills",
              placeholder: "Search by skills, comma separated",
              value: skillsValue,
              onChange: setSkillsValue,
            },
            {
              type: "select",
              key: "semantic",
              label: "Semantic",
              value: semanticSearchEnabled ? "semantic" : "keyword",
              onChange: (value) => setSemanticSearchEnabled(value === "semantic"),
              options: [
                { label: "Keyword search", value: "keyword" },
                { label: "Semantic assist", value: "semantic" },
              ],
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
              value: stageFilter,
              onChange: (value) => setStageFilter(value as "ALL" | ApplicationStatus),
              disabled: areApplicationsLoading,
              options: candidateStageFilterOptions.map((status) => ({
                label: status === "ALL" ? "All stages" : formatApplicationStatus(status),
                value: status,
              })),
            },
            {
              type: "select",
              key: "job",
              label: "Job",
              value: selectedJobId,
              onChange: setSelectedJobId,
              disabled: areApplicationsLoading,
              options: [
                { label: "All jobs", value: "ALL" },
                ...jobOptions.map((job) => ({
                  label: job.title,
                  value: job.id,
                })),
              ],
            },
            {
              type: "select",
              key: "sort",
              label: "Sort",
              value: sortMode,
              onChange: (value) => setSortMode(value as CandidateSortOption),
              options: [
                { label: "Recently updated", value: "updated" },
                { label: "Newest profile", value: "newest" },
                { label: "Name A-Z", value: "name" },
                { label: "Most applications", value: "applications" },
              ],
            },
            {
              type: "select",
              key: "display",
              label: "Display",
              value: displayMode,
              onChange: (value) => setDisplayMode(value as CandidateDisplayOption),
              options: [
                { label: "Table", value: "table" },
                { label: "Cards", value: "cards" },
              ],
            },
          ]}
          onClearAll={clearFilters}
          resultCount={filteredCandidates.length}
          resultLabel="candidates"
          savedViews={[
            {
              key: "needs-review",
              label: "Needs Review",
              description: "Profiles missing a current resume or linked application.",
              isActive: savedView === "NEEDS_REVIEW",
              onSelect: () => setSavedView(savedView === "NEEDS_REVIEW" ? "ALL" : "NEEDS_REVIEW"),
            },
            {
              key: "top-ai-matches",
              label: "Top AI Matches",
              description: "Candidates whose latest linked application scores 80 or higher.",
              isActive: savedView === "TOP_AI_MATCHES",
              onSelect: () => setSavedView(savedView === "TOP_AI_MATCHES" ? "ALL" : "TOP_AI_MATCHES"),
            },
          ]}
        />

        {nextBestActions.length > 0 ? (
          <div className="next-action-panel">
            <div>
              <Badge tone="info">Next best action</Badge>
              <h3>Work the candidate slate</h3>
              <p>Suggested actions from the current candidate set.</p>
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

        {comparisonCandidates.length > 0 ? (
          <div className="next-action-panel candidate-compare-panel">
            <div>
              <Badge tone="info">Compare</Badge>
              <h3>{comparisonCandidates.length} selected</h3>
              <p>Compare latest stage, score, resume state, and linked application volume.</p>
            </div>
            <div className="next-action-list">
              {comparisonCandidates.map((candidate) => {
                const linkedApplications = applicationsByCandidateId.get(candidate.id) ?? [];
                const latestApplication = linkedApplications[0] ?? null;

                return (
                  <div className="next-action-item" key={candidate.id}>
                    <strong>{candidate.fullName}</strong>
                    <span>{candidate.headline ?? candidate.email}</span>
                    <small>
                      {latestApplication ? formatApplicationStatus(latestApplication.status) : "No stage"} /{" "}
                      {latestApplication
                        ? formatApplicationScore(latestApplication.hybridScore ?? latestApplication.score)
                        : "Pending score"} / {candidate.currentResume ? "Resume ready" : "Resume pending"}
                    </small>
                  </div>
                );
              })}
            </div>
            <Button onClick={() => setComparisonCandidateIds([])} size="sm" type="button" variant="secondary">
              Clear comparison
            </Button>
          </div>
        ) : null}

        {isLoading || isSearchLoading ? (
          <div className="candidate-list">
            {Array.from({ length: 3 }).map((_, index) => (
              <article className="candidate-card skeleton-stack" key={`candidate-skeleton-${index}`}>
                <div className="candidate-card-top">
                  <div className="skeleton-stack skeleton-grow">
                    <SkeletonBlock className="skeleton-line skeleton-line-short" />
                    <SkeletonBlock className="skeleton-line" />
                  </div>
                  <SkeletonBlock className="skeleton-badge" />
                </div>
                <div className="candidate-card-contact">
                  <SkeletonBlock className="skeleton-line skeleton-inline" />
                  <SkeletonBlock className="skeleton-line skeleton-inline" />
                </div>
                <div className="candidate-card-contact">
                  <SkeletonBlock className="skeleton-line" />
                </div>
                <div className="candidate-card-footer">
                  <SkeletonBlock className="skeleton-line skeleton-line-short" />
                  <SkeletonBlock className="skeleton-button" />
                </div>
              </article>
            ))}
          </div>
        ) : candidateSearchError ? (
          <DataStateCard
            actionLabel="Retry candidate search"
            description={candidateSearchError}
            onAction={retryCandidateSearch}
            title="Candidate search is unavailable"
          />
        ) : filteredCandidates.length === 0 ? (
          <DataStateCard
            actionLabel={activeFilters.length > 0 ? "Clear filters" : undefined}
            description={
              shouldSearch
                ? "Try a broader name query, fewer skills, or switch semantic assist back to keyword mode."
                : "Try a broader search term, fewer skills, or clear the linked stage, date, and job filters."
            }
            onAction={activeFilters.length > 0 ? clearFilters : undefined}
            title={shouldSearch ? "No candidates matched this search" : "No candidates match this view"}
          />
        ) : displayMode === "table" ? (
          <div className="workflow-table-shell">
            <table className="workflow-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Headline</th>
                  <th scope="col">Latest stage</th>
                  <th scope="col">Resume</th>
                  <th scope="col">Score</th>
                  <th scope="col">Updated</th>
                  <th scope="col">Preview</th>
                  <th scope="col">Compare</th>
                </tr>
              </thead>
              <tbody>
                {filteredCandidates.map((candidate) => {
                  const linkedApplications = applicationsByCandidateId.get(candidate.id) ?? [];
                  const latestApplication = linkedApplications[0] ?? null;
                  const resumeLabel = candidate.currentResume
                    ? candidate.currentResume.fileName
                    : candidate.resumes?.length
                      ? `${candidate.resumes.length} resume${candidate.resumes.length === 1 ? "" : "s"}`
                      : "No resume";

                  return (
                    <tr key={candidate.id}>
                      <td>
                        <Link
                          className="table-primary-link"
                          href={`/dashboard/candidates/${candidate.id}`}
                        >
                          {candidate.fullName}
                        </Link>
                        <span className="table-secondary-text">{candidate.email}</span>
                      </td>
                      <td className="table-truncate">
                        {candidate.headline ?? "Headline pending"}
                      </td>
                      <td>
                        {latestApplication
                          ? formatApplicationStatus(latestApplication.status)
                          : "Stage pending"}
                      </td>
                      <td className="table-truncate">{resumeLabel}</td>
                      <td>
                        {latestApplication
                          ? formatApplicationScore(latestApplication.hybridScore ?? latestApplication.score)
                          : "Pending"}
                      </td>
                      <td>{formatCandidateRelativeUpdate(candidate.updatedAt)}</td>
                      <td>
                        <Button onClick={() => setPreviewCandidateId(candidate.id)} size="sm" type="button" variant="secondary">
                          Preview
                        </Button>
                      </td>
                      <td>
                        <label className="compare-toggle">
                          <input
                            checked={comparisonCandidateIds.includes(candidate.id)}
                            onChange={() => toggleComparisonCandidate(candidate.id)}
                            type="checkbox"
                          />
                          <span>Select</span>
                        </label>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="candidate-list">
            {filteredCandidates.map((candidate) => {
              const linkedApplications = applicationsByCandidateId.get(candidate.id) ?? [];
              const latestApplication = linkedApplications[0] ?? null;

              return (
                <Card as="article" className="candidate-card" key={candidate.id}>
                  <div className="candidate-card-top">
                    <div>
                      <h3>{candidate.fullName}</h3>
                      <p className="candidate-headline">
                        {candidate.headline ?? "Candidate profile is waiting on a headline summary."}
                      </p>
                    </div>
                    <Badge tone={candidate.resumes?.length ? "success" : "neutral"}>
                      {candidate.resumes?.length ? `${candidate.resumes.length} resume` : "Profile only"}
                    </Badge>
                  </div>

                  <div className="candidate-card-contact">
                    <span>{candidate.email}</span>
                    <span>{candidate.phone ?? "Phone pending"}</span>
                    <span>Added {formatCandidateDate(candidate.createdAt)}</span>
                  </div>

                  {isCandidateSearchResult(candidate) ? (
                    <div className="candidate-card-contact">
                      <span>Matched by {candidate.search.matchedBy.join(", ")}</span>
                      <span>
                        {candidate.search.matchedSkills.length > 0
                          ? `Skills: ${candidate.search.matchedSkills.join(", ")}`
                          : "Skills match pending"}
                      </span>
                      <span>
                        {candidate.search.semanticScore !== null
                          ? `Semantic ${Math.round(candidate.search.semanticScore)}/100`
                          : "Keyword-only match"}
                      </span>
                    </div>
                  ) : null}

                  <div className="candidate-card-contact">
                    <span>
                      {linkedApplications.length > 0
                        ? `${linkedApplications.length} linked application${linkedApplications.length === 1 ? "" : "s"}`
                        : "No linked applications"}
                    </span>
                    <span>
                      {latestApplication
                        ? `Latest stage: ${formatApplicationStatus(latestApplication.status)}`
                        : "Stage pending"}
                    </span>
                    <span>
                      {latestApplication ? latestApplication.job.title : "No job linked yet"}
                    </span>
                  </div>

                  <div className="candidate-card-footer">
                    <span className="line-item-meta">
                      {formatCandidateRelativeUpdate(candidate.updatedAt)}
                    </span>
                    <Button href={`/dashboard/candidates/${candidate.id}`}>
                      View profile
                    </Button>
                    <Button onClick={() => setPreviewCandidateId(candidate.id)} type="button" variant="secondary">
                      Preview
                    </Button>
                    <Button
                      onClick={() => toggleComparisonCandidate(candidate.id)}
                      type="button"
                      variant={comparisonCandidateIds.includes(candidate.id) ? "primary" : "secondary"}
                    >
                      {comparisonCandidateIds.includes(candidate.id) ? "Selected" : "Compare"}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
        {previewCandidate ? (
          <CandidatePreviewDrawer
            applications={applicationsByCandidateId.get(previewCandidate.id) ?? []}
            candidate={previewCandidate}
            onClose={() => setPreviewCandidateId(null)}
          />
        ) : null}
      </Card>
    </div>
  );
}

type CandidatePreviewDrawerProps = {
  candidate: ReturnType<typeof useCandidates>["candidates"][number] | CandidateSearchResult;
  applications: ApplicationDetail[];
  onClose: () => void;
};

function CandidatePreviewDrawer({ applications, candidate, onClose }: CandidatePreviewDrawerProps) {
  const currentResume = candidate.currentResume ?? candidate.resumes?.[0] ?? null;
  const parsedResume = currentResume?.parsedData ?? null;
  const latestApplication = applications[0] ?? null;

  return (
    <aside className="application-pipeline-drawer" aria-label="Candidate profile preview">
      <div className="drawer-header">
        <div>
          <Badge tone="info">Candidate preview</Badge>
          <h3>{candidate.fullName}</h3>
          <p>{candidate.email}</p>
        </div>
        <Button onClick={onClose} size="sm" type="button" variant="secondary">
          Close
        </Button>
      </div>

      <div className="application-ai-summary">
        <div className="application-ai-summary-card">
          <span>Headline</span>
          <strong>{candidate.headline ?? "Headline pending"}</strong>
        </div>
        <div className="application-ai-summary-card">
          <span>Latest stage</span>
          <strong>{latestApplication ? formatApplicationStatus(latestApplication.status) : "No application"}</strong>
        </div>
        <div className="application-ai-summary-card">
          <span>Latest score</span>
          <strong>
            {latestApplication
              ? formatApplicationScore(latestApplication.hybridScore ?? latestApplication.score)
              : "Pending"}
          </strong>
        </div>
      </div>

      <div className="drawer-section">
        <span>Resume summary</span>
        <p>
          {parsedResume?.summary ??
            currentResume?.extractedText ??
            "No structured resume summary is available for this candidate yet."}
        </p>
      </div>

      <div className="application-insight-grid pipeline-drawer-insights">
        <div className="application-insight-card">
          <span>Skills</span>
          <ul className="application-insight-list">
            {(parsedResume?.skills.length ? parsedResume.skills : ["Parsed skills are not available yet."])
              .slice(0, 8)
              .map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
          </ul>
        </div>
        <div className="application-insight-card">
          <span>Recent experience</span>
          <ul className="application-insight-list">
            {(parsedResume?.experience.length
              ? parsedResume.experience.map((experience) => `${experience.title} at ${experience.company}`)
              : ["Parsed experience is not available yet."]
            )
              .slice(0, 4)
              .map((experience) => (
                <li key={experience}>{experience}</li>
              ))}
          </ul>
        </div>
      </div>

      <NotesPanel candidateId={candidate.id} />
      <ActivityLogPanel candidateId={candidate.id} />
      <Button href={`/dashboard/candidates/${candidate.id}`}>Full profile</Button>
    </aside>
  );
}
