"use client";

import { useEffect, useState } from "react";

import { getAccessToken } from "@/lib/auth";
import {
  type ApplyToJobInput,
  type ApplicationDetail,
  type ApplicationStage,
  type UpdateApplicationReviewInput,
} from "@/lib/applications";
import { apiClient, getApiBaseUrl } from "@/lib/api-client";

type StageUpdateResponse = ApplicationDetail;
type ReviewUpdateResponse = ApplicationDetail;

function resolveErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "We could not load applications right now.";
}

export function useApplications() {
  const [applications, setApplications] = useState<ApplicationDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadApplications() {
    const accessToken = getAccessToken();

    if (!accessToken) {
      setApplications([]);
      setError("Sign in again to load the recruiter applications workspace.");
      setIsLoading(false);
      return [];
    }

    setIsLoading(true);

    try {
      const nextApplications = await apiClient<ApplicationDetail[]>(
        `${getApiBaseUrl()}/applications`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      setApplications(nextApplications);
      setError(null);
      return nextApplications;
    } catch (loadError) {
      setApplications([]);
      setError(resolveErrorMessage(loadError));
      return [];
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isActive = true;

    async function initializeApplications() {
      const accessToken = getAccessToken();

      if (!accessToken) {
        if (isActive) {
          setApplications([]);
          setError("Sign in again to load the recruiter applications workspace.");
          setIsLoading(false);
        }

        return;
      }

      setIsLoading(true);

      try {
        const nextApplications = await apiClient<ApplicationDetail[]>(
          `${getApiBaseUrl()}/applications`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );

        if (!isActive) {
          return;
        }

        setApplications(nextApplications);
        setError(null);
      } catch (loadError) {
        if (!isActive) {
          return;
        }

        setApplications([]);
        setError(resolveErrorMessage(loadError));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void initializeApplications();

    return () => {
      isActive = false;
    };
  }, []);

  async function refreshApplications() {
    return loadApplications();
  }

  async function createApplication(input: ApplyToJobInput) {
    const accessToken = getAccessToken();

    if (!accessToken) {
      const authenticationError = new Error(
        "Your session has expired. Sign in again before creating an application.",
      );
      setError(authenticationError.message);
      throw authenticationError;
    }

    try {
      const createdApplication = await apiClient<ApplicationDetail>(
        `${getApiBaseUrl()}/applications/apply`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(input),
        },
      );

      setApplications((current) => [createdApplication, ...current]);
      setError(null);
      return createdApplication;
    } catch (createError) {
      setError(resolveErrorMessage(createError));
      throw createError;
    }
  }

  async function updateApplicationStatus(applicationId: string, status: ApplicationStage) {
    const accessToken = getAccessToken();

    if (!accessToken) {
      const authenticationError = new Error(
        "Your session has expired. Sign in again before moving an application.",
      );
      setError(authenticationError.message);
      throw authenticationError;
    }

    const currentApplication = applications.find((application) => application.id === applicationId);

    if (!currentApplication) {
      const notFoundError = new Error("The selected application could not be found.");
      setError(notFoundError.message);
      throw notFoundError;
    }

    const previousApplications = applications;

    setApplications((current) =>
      current.map((application) =>
        application.id === applicationId
          ? {
              ...application,
              status,
              updatedAt: new Date().toISOString(),
            }
          : application,
      ),
    );
    setError(null);

    try {
      const updatedApplication = await apiClient<StageUpdateResponse>(
        `${getApiBaseUrl()}/applications/${applicationId}/stage`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status }),
        },
      );

      setApplications((current) =>
        current.map((application) =>
          application.id === applicationId ? updatedApplication : application,
        ),
      );

      return updatedApplication;
    } catch (updateError) {
      setApplications(previousApplications);
      setError(resolveErrorMessage(updateError));
      throw updateError;
    }
  }

  async function updateApplicationReview(
    applicationId: string,
    input: UpdateApplicationReviewInput,
  ) {
    const accessToken = getAccessToken();

    if (!accessToken) {
      const authenticationError = new Error(
        "Your session has expired. Sign in again before updating recruiter review details.",
      );
      setError(authenticationError.message);
      throw authenticationError;
    }

    const currentApplication = applications.find((application) => application.id === applicationId);

    if (!currentApplication) {
      const notFoundError = new Error("The selected application could not be found.");
      setError(notFoundError.message);
      throw notFoundError;
    }

    const previousApplications = applications;
    const hasRecruiterRating = Object.prototype.hasOwnProperty.call(input, "recruiterRating");
    const hasRecruiterEvaluationNotes = Object.prototype.hasOwnProperty.call(
      input,
      "recruiterEvaluationNotes",
    );

    setApplications((current) =>
      current.map((application) =>
        application.id === applicationId
          ? {
              ...application,
              recruiterRating: hasRecruiterRating
                ? input.recruiterRating ?? null
                : application.recruiterRating,
              recruiterEvaluationNotes: hasRecruiterEvaluationNotes
                ? input.recruiterEvaluationNotes?.trim() || null
                : application.recruiterEvaluationNotes,
              updatedAt: new Date().toISOString(),
            }
          : application,
      ),
    );
    setError(null);

    try {
      const updatedApplication = await apiClient<ReviewUpdateResponse>(
        `${getApiBaseUrl()}/applications/${applicationId}/review`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(input),
        },
      );

      setApplications((current) =>
        current.map((application) =>
          application.id === applicationId ? updatedApplication : application,
        ),
      );

      return updatedApplication;
    } catch (updateError) {
      setApplications(previousApplications);
      setError(resolveErrorMessage(updateError));
      throw updateError;
    }
  }

  function getApplicationById(applicationId: string) {
    return applications.find((application) => application.id === applicationId) ?? null;
  }

  return {
    applications,
    isLoading,
    error,
    refreshApplications,
    createApplication,
    updateApplicationReview,
    updateApplicationStatus,
    getApplicationById,
  };
}
