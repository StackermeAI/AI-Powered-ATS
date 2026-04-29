"use client";

import { useEffect, useState } from "react";
import { apiClient, getApiBaseUrl } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth";
import {
  type CreateJobInput,
  type Job,
  type JobStatus,
  type UpdateJobInput,
  normalizeJobPayload,
  normalizeJobs,
} from "@/lib/jobs";

type UseJobsOptions = {
  publicOnly?: boolean;
};

function resolveErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "We could not load jobs right now.";
}

function getAuthenticatedHeaders(action: string) {
  const accessToken = getAccessToken();

  if (!accessToken) {
    throw new Error(`Your session has expired. Sign in again to ${action}.`);
  }

  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

export function useJobs(options: UseJobsOptions = {}) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadJobs() {
    setIsLoading(true);

    try {
      const requestOptions = options.publicOnly
        ? undefined
        : {
            headers: getAuthenticatedHeaders("load jobs"),
          };
      const nextJobs = await apiClient<Job[]>(
        `${getApiBaseUrl()}/jobs${options.publicOnly ? "/public" : ""}`,
        requestOptions,
      );

      const normalizedJobs = normalizeJobs(nextJobs);
      setJobs(normalizedJobs);
      setError(null);
      return normalizedJobs;
    } catch (loadError) {
      setJobs([]);
      setError(resolveErrorMessage(loadError));
      return [];
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isActive = true;

    async function initializeJobs() {
      const nextJobs = await loadJobs();

      if (!isActive) {
        return;
      }

      setJobs(nextJobs);
    }

    void initializeJobs();

    return () => {
      isActive = false;
    };
  }, [options.publicOnly]);

  function refreshJobs() {
    return loadJobs();
  }

  async function createJob(input: CreateJobInput) {
    const job = await apiClient<Job>(`${getApiBaseUrl()}/jobs`, {
      method: "POST",
      headers: {
        ...getAuthenticatedHeaders("create a job"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(normalizeJobPayload(input)),
    });
    await refreshJobs();
    return job;
  }

  function checkJobSlugAvailability(slug: string, excludeJobId?: string) {
    const searchParams = new URLSearchParams({ slug });

    if (excludeJobId) {
      searchParams.set("excludeJobId", excludeJobId);
    }

    return apiClient<{
      available: boolean;
      reserved: boolean;
      slug: string;
      suggestion: string;
    }>(`${getApiBaseUrl()}/jobs/slug-availability?${searchParams.toString()}`, {
      headers: getAuthenticatedHeaders("check a job URL"),
    });
  }

  async function updateJob(jobId: string, input: UpdateJobInput) {
    const existingJob = jobs.find((entry) => entry.id === jobId);
    const job = await apiClient<Job>(`${getApiBaseUrl()}/jobs/${jobId}`, {
      method: "PATCH",
      headers: {
        ...getAuthenticatedHeaders("update this job"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(normalizeJobPayload(input, existingJob)),
    });
    await refreshJobs();
    return job;
  }

  async function setJobStatus(jobId: string, status: JobStatus) {
    const endpoint =
      status === "PUBLISHED"
        ? "publish"
        : status === "DRAFT"
          ? "unpublish"
          : null;

    if (!endpoint) {
      throw new Error("Only draft and published job states can be changed from this view.");
    }

    const job = await apiClient<Job>(`${getApiBaseUrl()}/jobs/${jobId}/${endpoint}`, {
      method: "POST",
      headers: getAuthenticatedHeaders("update this job status"),
    });
    await refreshJobs();
    return job;
  }

  function getJobById(jobId: string) {
    return jobs.find((job) => job.id === jobId) ?? null;
  }

  return {
    jobs,
    isLoading,
    error,
    refreshJobs,
    createJob,
    checkJobSlugAvailability,
    updateJob,
    setJobStatus,
    getJobById,
  };
}
