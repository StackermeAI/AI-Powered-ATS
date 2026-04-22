"use client";

import { useEffect, useState } from "react";

import {
  getDashboardAnalyticsSummary,
  type DashboardAnalyticsSummary,
} from "@/lib/analytics";

function resolveErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "We could not load dashboard metrics right now.";
}

export function useDashboardMetrics(accessToken: string | null) {
  const [summary, setSummary] = useState<DashboardAnalyticsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    async function loadSummary() {
      if (!accessToken) {
        if (isActive) {
          setSummary(null);
          setError("Sign in again to load dashboard metrics.");
          setIsLoading(false);
        }

        return;
      }

      setIsLoading(true);

      try {
        const nextSummary = await getDashboardAnalyticsSummary(accessToken);

        if (!isActive) {
          return;
        }

        setSummary(nextSummary);
        setError(null);
      } catch (loadError) {
        if (!isActive) {
          return;
        }

        setSummary(null);
        setError(resolveErrorMessage(loadError));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadSummary();

    return () => {
      isActive = false;
    };
  }, [accessToken]);

  return {
    summary,
    isLoading,
    error,
  };
}
