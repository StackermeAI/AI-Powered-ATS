"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { DashboardFilterBar } from "@/components/dashboard/dashboard-filter-bar";
import { DataStateCard } from "@/components/shared/data-state-card";
import { SkeletonBlock } from "@/components/shared/skeleton-block";
import { useAuth } from "@/hooks/useAuth";
import { useApplications } from "@/hooks/useApplications";
import { useCandidateSearch } from "@/hooks/useCandidateSearch";
import { useCandidates } from "@/hooks/useCandidates";
import {
  APPLICATION_STATUSES,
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

type CandidateSortOption = (typeof candidateSortOptions)[number];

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

      return matchesSearch && matchesStage && matchesDateRange && matchesJob;
    });

    return sortCandidatesForList(matchingCandidates, applicationsByCandidateId, sortMode);
  }, [
    applicationsByCandidateId,
    candidates,
    candidateSearchResults,
    dateRange,
    normalizedSearch,
    selectedJobId,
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
            <p>Search, filter by linked stage or job, and sort the slate before opening a profile.</p>
          </div>
          <span className="section-badge">{filteredCandidates.length} showing</span>
        </div>

        <DashboardFilterBar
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
          ]}
        />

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
            description={
              shouldSearch
                ? "Try a broader name query, fewer skills, or switch semantic assist back to keyword mode."
                : "Try a broader search term, fewer skills, or clear the linked stage, date, and job filters."
            }
            title={shouldSearch ? "No candidates matched this search" : "No candidates match this view"}
          />
        ) : (
          <div className="candidate-list">
            {filteredCandidates.map((candidate) => {
              const linkedApplications = applicationsByCandidateId.get(candidate.id) ?? [];
              const latestApplication = linkedApplications[0] ?? null;

              return (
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
                    <Link className="hero-primary" href={`/dashboard/candidates/${candidate.id}`}>
                      View profile
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
