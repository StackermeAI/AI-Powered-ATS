"use client";

import { useState } from "react";

import { useAuthContext } from "@/components/shared/auth-provider";
import { useNotes } from "@/hooks/useNotes";
import { formatNoteDate, formatNoteRelativeTime, type ListNotesInput } from "@/lib/notes";

type NotesPanelProps = ListNotesInput & {
  title?: string;
  description?: string;
  onNoteCreated?: () => void;
};

export function NotesPanel({
  applicationId,
  candidateId,
  title = "Notes",
  description = "Capture recruiter context, handoff details, and decision-making breadcrumbs.",
  onNoteCreated,
}: NotesPanelProps) {
  const { user } = useAuthContext();
  const { notes, isLoading, error, createNote } = useNotes({ candidateId, applicationId });
  const [draft, setDraft] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleCreateNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const content = draft.trim();

    if (!content) {
      return;
    }

    setIsSubmitting(true);

    try {
      await createNote(content);
      setDraft("");
      onNoteCreated?.();
    } catch {
      // The hook exposes the latest API error message.
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="section-card">
      <div className="section-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <span className="section-badge">{notes.length} saved</span>
      </div>

      <form className="notes-form" onSubmit={(event) => void handleCreateNote(event)}>
        <label className="job-field">
          <span>Add note</span>
          <textarea
            className="job-textarea notes-textarea"
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Add recruiter context, interview follow-up, or decision notes"
            value={draft}
          />
        </label>
        <div className="notes-form-footer">
          <span className="line-item-meta">
            Notes are saved with author ownership and visible to your organization.
          </span>
          <button className="hero-primary" disabled={isSubmitting || !draft.trim()} type="submit">
            {isSubmitting ? "Saving..." : "Save note"}
          </button>
        </div>
      </form>

      {error ? <div className="job-form-error">{error}</div> : null}

      {isLoading && notes.length === 0 ? (
        <div className="candidate-empty-note">Loading notes.</div>
      ) : notes.length === 0 ? (
        <div className="candidate-empty-note">
          No notes yet. Add the first recruiter note to capture context for the team.
        </div>
      ) : (
        <div className="notes-list">
          {notes.map((note) => {
            const isOwnNote = user?.id === note.author.id;

            return (
              <article className="notes-card" key={note.id}>
                <div className="notes-card-header">
                  <div>
                    <strong>{isOwnNote ? "You" : note.author.name ?? note.author.email}</strong>
                    <div className="notes-card-meta">
                      <span>{note.author.role.toLowerCase()}</span>
                      <span>{note.author.email}</span>
                    </div>
                  </div>
                  <div className="notes-card-timestamp">
                    <span>{formatNoteRelativeTime(note.createdAt)}</span>
                    <span>{formatNoteDate(note.createdAt)}</span>
                  </div>
                </div>

                <p className="notes-card-content">{note.content}</p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
