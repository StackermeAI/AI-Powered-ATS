"use client";

import { useEffect, useState } from "react";

import { getAccessToken } from "@/lib/auth";
import { apiClient, getApiBaseUrl } from "@/lib/api-client";
import { type CreateNoteInput, type ListNotesInput, type NoteDetail } from "@/lib/notes";

function resolveErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "We could not load notes right now.";
}

function buildNotesUrl(filters: ListNotesInput) {
  const searchParams = new URLSearchParams();

  if (filters.candidateId) {
    searchParams.set("candidateId", filters.candidateId);
  }

  if (filters.applicationId) {
    searchParams.set("applicationId", filters.applicationId);
  }

  const query = searchParams.toString();
  return `${getApiBaseUrl()}/notes${query ? `?${query}` : ""}`;
}

export function useNotes(filters: ListNotesInput) {
  const [notes, setNotes] = useState<NoteDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    async function loadNotes() {
      const accessToken = getAccessToken();

      if (!accessToken) {
        if (isActive) {
          setNotes([]);
          setError("Sign in again to load recruiter notes.");
          setIsLoading(false);
        }

        return;
      }

      setIsLoading(true);

      try {
        const nextNotes = await apiClient<NoteDetail[]>(buildNotesUrl(filters), {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        if (!isActive) {
          return;
        }

        setNotes(nextNotes);
        setError(null);
      } catch (loadError) {
        if (!isActive) {
          return;
        }

        setNotes([]);
        setError(resolveErrorMessage(loadError));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadNotes();

    return () => {
      isActive = false;
    };
  }, [filters.applicationId, filters.candidateId]);

  async function createNote(input: Pick<CreateNoteInput, "content" | "isInternal" | "parentId">) {
    const accessToken = getAccessToken();

    if (!accessToken) {
      const authenticationError = new Error("Your session has expired. Sign in again to add a note.");
      setError(authenticationError.message);
      throw authenticationError;
    }

    try {
      const createdNote = await apiClient<NoteDetail>(`${getApiBaseUrl()}/notes`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: input.content,
          candidateId: filters.candidateId,
          applicationId: filters.applicationId,
          parentId: input.parentId ?? null,
          isInternal: input.isInternal ?? false,
        }),
      });

      setNotes((current) => {
        if (!createdNote.parentId) {
          return [createdNote, ...current];
        }

        return current.map((note) =>
          note.id === createdNote.parentId
            ? {
                ...note,
                replies: [...note.replies, createdNote],
              }
            : note,
        );
      });
      setError(null);
      return createdNote;
    } catch (createError) {
      setError(resolveErrorMessage(createError));
      throw createError;
    }
  }

  return {
    notes,
    isLoading,
    error,
    createNote,
  };
}
