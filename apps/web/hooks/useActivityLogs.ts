"use client";

import { useEffect, useState } from "react";

import { getAccessToken } from "@/lib/auth";
import { apiClient, getApiBaseUrl } from "@/lib/api-client";
import { type ActivityLog, type ListActivityLogsInput } from "@/lib/activity";

function resolveErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "We could not load activity right now.";
}

function buildActivityLogsUrl(filters: ListActivityLogsInput) {
  const searchParams = new URLSearchParams();

  if (filters.candidateId) {
    searchParams.set("candidateId", filters.candidateId);
  }

  if (filters.applicationId) {
    searchParams.set("applicationId", filters.applicationId);
  }

  const query = searchParams.toString();
  return `${getApiBaseUrl()}/activity-logs${query ? `?${query}` : ""}`;
}

export function useActivityLogs(filters: ListActivityLogsInput, refreshKey = 0) {
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    async function loadActivityLogs() {
      const accessToken = getAccessToken();

      if (!accessToken) {
        if (isActive) {
          setActivityLogs([]);
          setError("Sign in again to load recruiter activity.");
          setIsLoading(false);
        }

        return;
      }

      setIsLoading(true);

      try {
        const nextActivityLogs = await apiClient<ActivityLog[]>(buildActivityLogsUrl(filters), {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        if (!isActive) {
          return;
        }

        setActivityLogs(nextActivityLogs);
        setError(null);
      } catch (loadError) {
        if (!isActive) {
          return;
        }

        setActivityLogs([]);
        setError(resolveErrorMessage(loadError));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadActivityLogs();

    return () => {
      isActive = false;
    };
  }, [filters.applicationId, filters.candidateId, refreshKey]);

  return {
    activityLogs,
    isLoading,
    error,
  };
}
