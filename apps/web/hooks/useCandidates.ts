"use client";

import { useEffect, useState } from "react";

import { apiClient, getApiBaseUrl } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth";
import {
  type CandidateProfile,
  type CreateCandidateInput,
  normalizeCandidateProfile,
  normalizeCandidateProfiles,
} from "@/lib/candidates";

function resolveErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "We could not load candidates right now.";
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

export function useCandidates() {
  const [candidates, setCandidates] = useState<CandidateProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadCandidates() {
    setIsLoading(true);

    try {
      const nextCandidates = await apiClient<CandidateProfile[]>(`${getApiBaseUrl()}/candidates`, {
        headers: getAuthenticatedHeaders("load candidates"),
      });
      const normalizedCandidates = normalizeCandidateProfiles(nextCandidates);

      setCandidates(normalizedCandidates);
      setError(null);
      return normalizedCandidates;
    } catch (loadError) {
      setCandidates([]);
      setError(resolveErrorMessage(loadError));
      return [];
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isActive = true;

    async function initializeCandidates() {
      const nextCandidates = await loadCandidates();

      if (!isActive) {
        return;
      }

      setCandidates(nextCandidates);
    }

    void initializeCandidates();

    return () => {
      isActive = false;
    };
  }, []);

  function refreshCandidates() {
    return loadCandidates();
  }

  async function createCandidate(input: CreateCandidateInput) {
    const candidate = await apiClient<CandidateProfile>(`${getApiBaseUrl()}/candidates`, {
      method: "POST",
      headers: {
        ...getAuthenticatedHeaders("create a candidate"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    });
    await refreshCandidates();
    return normalizeCandidateProfile({
      ...candidate,
      resumes: candidate.resumes ?? [],
      currentResume: candidate.currentResume ?? null,
    });
  }

  function getCandidateById(candidateId: string) {
    return candidates.find((candidate) => candidate.id === candidateId) ?? null;
  }

  return {
    candidates,
    isLoading,
    error,
    refreshCandidates,
    createCandidate,
    getCandidateById,
  };
}
