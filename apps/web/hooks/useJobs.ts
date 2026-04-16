"use client";

import { useEffect, useState } from "react";

import {
  JOBS_STORAGE_KEY,
  createJobInStorage,
  readJobsFromStorage,
  setJobStatusInStorage,
  type CreateJobInput,
  type JobStatus,
  type UpdateJobInput,
  updateJobInStorage,
} from "@/lib/jobs";

export function useJobs() {
  const [jobs, setJobs] = useState(readJobsFromStorage);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setJobs(readJobsFromStorage());
    setIsLoading(false);

    function handleStorage(event: StorageEvent) {
      if (event.key && event.key !== JOBS_STORAGE_KEY) {
        return;
      }

      setJobs(readJobsFromStorage());
    }

    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  function refreshJobs() {
    setJobs(readJobsFromStorage());
  }

  function createJob(input: CreateJobInput) {
    const job = createJobInStorage(input);
    refreshJobs();
    return job;
  }

  function updateJob(jobId: string, input: UpdateJobInput) {
    const job = updateJobInStorage(jobId, input);
    refreshJobs();
    return job;
  }

  function setJobStatus(jobId: string, status: JobStatus) {
    const job = setJobStatusInStorage(jobId, status);
    refreshJobs();
    return job;
  }

  function getJobById(jobId: string) {
    return jobs.find((job) => job.id === jobId) ?? null;
  }

  return {
    jobs,
    isLoading,
    refreshJobs,
    createJob,
    updateJob,
    setJobStatus,
    getJobById,
  };
}
