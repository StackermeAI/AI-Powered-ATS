"use client";

import { useEffect, useState } from "react";

import {
  CANDIDATES_STORAGE_KEY,
  createCandidateInStorage,
  readCandidatesFromStorage,
  type CreateCandidateInput,
} from "@/lib/candidates";

export function useCandidates() {
  const [candidates, setCandidates] = useState(readCandidatesFromStorage);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setCandidates(readCandidatesFromStorage());
    setIsLoading(false);

    function handleStorage(event: StorageEvent) {
      if (event.key && event.key !== CANDIDATES_STORAGE_KEY) {
        return;
      }

      setCandidates(readCandidatesFromStorage());
    }

    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  function refreshCandidates() {
    setCandidates(readCandidatesFromStorage());
  }

  function createCandidate(input: CreateCandidateInput) {
    const candidate = createCandidateInStorage(input);
    refreshCandidates();
    return candidate;
  }

  function getCandidateById(candidateId: string) {
    return candidates.find((candidate) => candidate.id === candidateId) ?? null;
  }

  return {
    candidates,
    isLoading,
    refreshCandidates,
    createCandidate,
    getCandidateById,
  };
}
