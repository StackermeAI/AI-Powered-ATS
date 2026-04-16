"use client";

import { useEffect, useState } from "react";

import {
  getApplicationStorageKeys,
  readApplicationDetailsFromStorage,
  type ApplicationDetail,
  type ApplicationStage,
  updateApplicationStatusInStorage,
} from "@/lib/applications";

export function useApplications() {
  const [applications, setApplications] = useState<ApplicationDetail[]>(
    readApplicationDetailsFromStorage,
  );
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setApplications(readApplicationDetailsFromStorage());
    setIsLoading(false);

    function handleStorage(event: StorageEvent) {
      if (event.key && !getApplicationStorageKeys().includes(event.key)) {
        return;
      }

      setApplications(readApplicationDetailsFromStorage());
    }

    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  function refreshApplications() {
    setApplications(readApplicationDetailsFromStorage());
  }

  function updateApplicationStatus(applicationId: string, status: ApplicationStage) {
    const application = updateApplicationStatusInStorage(applicationId, status);
    refreshApplications();
    return application;
  }

  function getApplicationById(applicationId: string) {
    return applications.find((application) => application.id === applicationId) ?? null;
  }

  return {
    applications,
    isLoading,
    refreshApplications,
    updateApplicationStatus,
    getApplicationById,
  };
}
