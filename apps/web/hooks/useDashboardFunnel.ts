"use client";

import { useEffect, useState } from "react";

import {
  getDashboardAnalyticsFunnel,
  type DashboardAnalyticsFunnel,
} from "@/lib/analytics";

function resolveErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "We could not load funnel analytics right now.";
}

export function useDashboardFunnel(accessToken: string | null) {
  const [funnel, setFunnel] = useState<DashboardAnalyticsFunnel | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    async function loadFunnel() {
      if (!accessToken) {
        if (isActive) {
          setFunnel(null);
          setError("Sign in again to load funnel analytics.");
          setIsLoading(false);
        }

        return;
      }

      setIsLoading(true);

      try {
        const nextFunnel = await getDashboardAnalyticsFunnel(accessToken);

        if (!isActive) {
          return;
        }

        setFunnel(nextFunnel);
        setError(null);
      } catch (loadError) {
        if (!isActive) {
          return;
        }

        setFunnel(null);
        setError(resolveErrorMessage(loadError));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadFunnel();

    return () => {
      isActive = false;
    };
  }, [accessToken]);

  return {
    funnel,
    isLoading,
    error,
  };
}
