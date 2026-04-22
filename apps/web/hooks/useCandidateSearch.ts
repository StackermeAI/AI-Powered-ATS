"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { apiClient, getApiBaseUrl } from "@/lib/api-client";
import type { CandidateProfile } from "@/lib/candidates";

export type CandidateSearchResult = CandidateProfile & {
  search: {
    matchedBy: Array<"name" | "skills" | "semantic">;
    semanticScore: number | null;
    matchedSkills: string[];
  };
};

type CandidateSearchInput = {
  query: string;
  skills: string[];
  semantic: boolean;
  limit?: number;
};

function resolveErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "We could not search candidates right now.";
}

function buildCandidateSearchUrl(input: CandidateSearchInput) {
  const params = new URLSearchParams();

  if (input.query.trim()) {
    params.set("q", input.query.trim());
  }

  if (input.skills.length > 0) {
    params.set("skills", input.skills.join(","));
  }

  if (input.semantic) {
    params.set("semantic", "true");
  }

  params.set("limit", String(input.limit ?? 25));

  const queryString = params.toString();

  return `${getApiBaseUrl()}/candidates${queryString ? `?${queryString}` : ""}`;
}

export function useCandidateSearch(accessToken: string | null, input: CandidateSearchInput) {
  const [results, setResults] = useState<CandidateSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const shouldSearch = useMemo(
    () => Boolean(input.query.trim() || input.skills.length > 0 || input.semantic),
    [input.query, input.semantic, input.skills.length],
  );
  const retry = useCallback(() => {
    setReloadToken((currentValue) => currentValue + 1);
  }, []);

  useEffect(() => {
    let isActive = true;

    async function loadResults() {
      if (!shouldSearch) {
        if (isActive) {
          setResults([]);
          setError(null);
          setIsLoading(false);
        }

        return;
      }

      if (!accessToken) {
        if (isActive) {
          setResults([]);
          setError("Sign in again to search candidates.");
          setIsLoading(false);
        }

        return;
      }

      setIsLoading(true);

      try {
        const nextResults = await apiClient<CandidateSearchResult[]>(
          buildCandidateSearchUrl(input),
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );

        if (!isActive) {
          return;
        }

        setResults(nextResults);
        setError(null);
      } catch (loadError) {
        if (!isActive) {
          return;
        }

        setResults([]);
        setError(resolveErrorMessage(loadError));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    const timeoutId = window.setTimeout(() => {
      void loadResults();
    }, 250);

    return () => {
      isActive = false;
      window.clearTimeout(timeoutId);
    };
  }, [accessToken, input, reloadToken, shouldSearch]);

  return {
    results,
    isLoading,
    error,
    shouldSearch,
    retry,
  };
}
