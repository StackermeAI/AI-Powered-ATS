"use client";

import { useEffect, useState } from "react";

import {
  getDashboardAnalyticsJobs,
  type DashboardAnalyticsJobs,
} from "@/lib/analytics";

function resolveErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "We could not load job performance analytics right now.";
}

export function useDashboardJobsAnalytics(accessToken: string | null, limit = 5) {
  const [jobsAnalytics, setJobsAnalytics] = useState<DashboardAnalyticsJobs | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    async function loadJobsAnalytics() {
      if (!accessToken) {
        if (isActive) {
          setJobsAnalytics(null);
          setError("Sign in again to load job performance analytics.");
          setIsLoading(false);
        }

        return;
      }

      setIsLoading(true);

      try {
        const nextJobsAnalytics = await getDashboardAnalyticsJobs(accessToken, limit);

        if (!isActive) {
          return;
        }

        setJobsAnalytics(nextJobsAnalytics);
        setError(null);
      } catch (loadError) {
        if (!isActive) {
          return;
        }

        setJobsAnalytics(null);
        setError(resolveErrorMessage(loadError));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadJobsAnalytics();

    return () => {
      isActive = false;
    };
  }, [accessToken, limit]);

  return {
    jobsAnalytics,
    isLoading,
    error,
  };
}
