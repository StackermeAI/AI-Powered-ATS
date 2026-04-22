"use client";

import { SkeletonBlock } from "@/components/shared/skeleton-block";

type DashboardPageSkeletonProps = {
  metricCount?: number;
  primaryCount?: number;
  secondaryCount?: number;
};

export function DashboardPageSkeleton({
  metricCount = 4,
  primaryCount = 3,
  secondaryCount = 3,
}: DashboardPageSkeletonProps) {
  return (
    <div className="dashboard-page">
      <section className="hero-card">
        <div className="skeleton-stack">
          <SkeletonBlock className="skeleton-badge" />
          <SkeletonBlock className="skeleton-title" />
          <SkeletonBlock className="skeleton-line" />
          <SkeletonBlock className="skeleton-line skeleton-line-short" />
          <div className="hero-actions">
            <SkeletonBlock className="skeleton-button" />
            <SkeletonBlock className="skeleton-button" />
          </div>
        </div>
        <aside className="hero-aside skeleton-stack">
          <SkeletonBlock className="skeleton-badge" />
          {Array.from({ length: 3 }).map((_, index) => (
            <SkeletonBlock className="skeleton-line" key={`hero-line-${index}`} />
          ))}
        </aside>
      </section>

      <section className="section-grid">
        {Array.from({ length: metricCount }).map((_, index) => (
          <article className="metric-card skeleton-stack" key={`metric-${index}`}>
            <SkeletonBlock className="skeleton-line skeleton-line-short" />
            <SkeletonBlock className="skeleton-metric" />
            <SkeletonBlock className="skeleton-badge" />
            <SkeletonBlock className="skeleton-line" />
            <SkeletonBlock className="skeleton-line skeleton-line-short" />
          </article>
        ))}
      </section>

      <section className="dashboard-grid">
        <article className="section-card skeleton-stack">
          <SkeletonBlock className="skeleton-line skeleton-line-short" />
          {Array.from({ length: primaryCount }).map((_, index) => (
            <div className="line-item" key={`primary-${index}`}>
              <div className="skeleton-stack skeleton-grow">
                <SkeletonBlock className="skeleton-line skeleton-line-short" />
                <SkeletonBlock className="skeleton-line" />
              </div>
              <SkeletonBlock className="skeleton-badge" />
            </div>
          ))}
        </article>

        <article className="timeline-card skeleton-stack">
          <SkeletonBlock className="skeleton-line skeleton-line-short" />
          <SkeletonBlock className="skeleton-line" />
          {Array.from({ length: secondaryCount }).map((_, index) => (
            <div className="skeleton-stack" key={`secondary-${index}`}>
              <SkeletonBlock className="skeleton-line skeleton-line-short" />
              <SkeletonBlock className="skeleton-line" />
            </div>
          ))}
        </article>
      </section>
    </div>
  );
}
