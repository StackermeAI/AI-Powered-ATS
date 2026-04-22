"use client";

export const DASHBOARD_DATE_RANGE_OPTIONS = [
  "ALL",
  "LAST_7_DAYS",
  "LAST_30_DAYS",
  "LAST_90_DAYS",
] as const;

export type DashboardDateRange = (typeof DASHBOARD_DATE_RANGE_OPTIONS)[number];

export function formatDashboardDateRangeLabel(range: DashboardDateRange) {
  switch (range) {
    case "ALL":
      return "All time";
    case "LAST_7_DAYS":
      return "Last 7 days";
    case "LAST_30_DAYS":
      return "Last 30 days";
    case "LAST_90_DAYS":
      return "Last 90 days";
  }
}

export function matchesDashboardDateRange(
  timestamp: string,
  range: DashboardDateRange,
) {
  if (range === "ALL") {
    return true;
  }

  const now = Date.now();
  const value = new Date(timestamp).getTime();

  if (Number.isNaN(value)) {
    return false;
  }

  const days =
    range === "LAST_7_DAYS"
      ? 7
      : range === "LAST_30_DAYS"
        ? 30
        : 90;

  return value >= now - days * 24 * 60 * 60 * 1000;
}
