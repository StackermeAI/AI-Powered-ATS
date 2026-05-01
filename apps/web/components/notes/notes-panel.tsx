"use client";

import { useState } from "react";
import { Badge, Button, Card, PageHeader } from "@/components/shared";
import { useAuthContext } from "@/components/shared/auth-provider";
import { useNotes } from "@/hooks/useNotes";
import {
  formatNoteDate,
  formatNoteRelativeTime,
  type ListNotesInput,
  type NoteDetail,
} from "@/lib/notes";

type NotesPanelProps = ListNotesInput & {
  title?: string;
  description?: string;
  onNoteCreated?: () => void;
};

function resolveAuthorName(note: NoteDetail | NoteDetail["replies"][number], currentUserId?: string) {
  if (currentUserId === note.author.id) {
    return "You";
  }

  return note.author.name ?? note.author.email;
}

function NoteCard({
  note,
  currentUserId,
  isReplying,
  isSubmittingReply,
  onReply,
  onReplyDraftChange,
  onReplySubmit,
  replyDraft,
  replyTargetId,
}: {
  note: NoteDetail;
  currentUserId?: string;
  isReplying: boolean;
  isSubmittingReply: boolean;
  onReply: (noteId: string) => void;
  onReplyDraftChange: (value: string) => void;
  onReplySubmit: (noteId: string) => void;
  replyDraft: string;
  replyTargetId: string | null;
}) {
  return (
    <Card as="article" className="notes-card">
      <div className="notes-card-header">
        <div>
          <div className="notes-card-title-row">
            <strong>{resolveAuthorName(note, currentUserId)}</strong>
            <Badge
              className={`notes-visibility-pill${note.isInternal ? " notes-visibility-pill-internal" : ""}`}
              tone={note.isInternal ? "warning" : "neutral"}
            >
              {note.isInternal ? "Internal discussion" : "Comment"}
            </Badge>
          </div>
          <div className="notes-card-meta">
            <span>{note.author.role.toLowerCase()}</span>
            <span>{note.author.email}</span>
            {note.replies.length > 0 ? (
              <span>{note.replies.length} {note.replies.length === 1 ? "reply" : "replies"}</span>
            ) : null}
          </div>
        </div>
        <div className="notes-card-timestamp">
          <span>{formatNoteRelativeTime(note.createdAt)}</span>
          <span>{formatNoteDate(note.createdAt)}</span>
        </div>
      </div>

      <p className="notes-card-content">{note.content}</p>

      <div className="notes-thread-actions">
        <Button className="notes-inline-button" onClick={() => onReply(note.id)} type="button" variant="secondary">
          {replyTargetId === note.id && isReplying ? "Close reply" : "Reply"}
        </Button>
        {note.isInternal ? (
          <span className="line-item-meta">Replies stay inside this internal discussion.</span>
        ) : (
          <span className="line-item-meta">Team comments stay attached to this hiring record.</span>
        )}
      </div>

      {isReplying ? (
        <form
          className="notes-reply-form"
          onSubmit={(event) => {
            event.preventDefault();
            void onReplySubmit(note.id);
          }}
        >
          <label className="job-field">
            <span>{note.isInternal ? "Reply to internal discussion" : "Reply to comment"}</span>
            <textarea
              className="job-textarea notes-reply-textarea"
              onChange={(event) => onReplyDraftChange(event.target.value)}
              placeholder="Add context, answer a teammate, or continue the thread"
              value={replyDraft}
            />
          </label>
          <div className="notes-form-footer">
            <span className="line-item-meta">
              {note.isInternal
                ? "This reply inherits the internal-only visibility of the thread."
                : "Replies inherit the visibility of the parent comment."}
            </span>
            <Button
              disabled={isSubmittingReply || !replyDraft.trim()}
              type="submit"
            >
              {isSubmittingReply ? "Replying..." : "Post reply"}
            </Button>
          </div>
        </form>
      ) : null}

      {note.replies.length > 0 ? (
        <div className="notes-replies">
          {note.replies.map((reply) => (
            <article className="notes-reply-card" key={reply.id}>
              <div className="notes-card-header">
                <div>
                  <strong>{resolveAuthorName(reply, currentUserId)}</strong>
                  <div className="notes-card-meta">
                    <span>{reply.author.role.toLowerCase()}</span>
                    <span>{reply.author.email}</span>
                  </div>
                </div>
                <div className="notes-card-timestamp">
                  <span>{formatNoteRelativeTime(reply.createdAt)}</span>
                  <span>{formatNoteDate(reply.createdAt)}</span>
                </div>
              </div>

              <p className="notes-card-content">{reply.content}</p>
            </article>
          ))}
        </div>
      ) : null}
    </Card>
  );
}

export function NotesPanel({
  applicationId,
  candidateId,
  title = "Comments",
  description = "Capture team context, reply in-thread, and optionally spin up internal-only discussions.",
  onNoteCreated,
}: NotesPanelProps) {
  const { user } = useAuthContext();
  const { notes, isLoading, error, createNote } = useNotes({ candidateId, applicationId });
  const [draft, setDraft] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [submittingReplyId, setSubmittingReplyId] = useState<string | null>(null);
  const totalComments = notes.reduce((total, note) => total + 1 + note.replies.length, 0);

  async function handleCreateNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const content = draft.trim();

    if (!content) {
      return;
    }

    setIsSubmitting(true);

    try {
      await createNote({
        content,
        isInternal,
      });
      setDraft("");
      onNoteCreated?.();
      setIsInternal(false);
    } catch {
      // The hook exposes the latest API error message.
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReplySubmit(noteId: string) {
    const content = replyDraft.trim();

    if (!content) {
      return;
    }

    setSubmittingReplyId(noteId);

    try {
      await createNote({
        content,
        parentId: noteId,
      });
      setReplyDraft("");
      setReplyTargetId(null);
    } catch {
      // The hook exposes the latest API error message.
    } finally {
      setSubmittingReplyId(null);
    }
  }

  function toggleReply(noteId: string) {
    if (replyTargetId === noteId) {
      setReplyTargetId(null);
      setReplyDraft("");
      return;
    }

    setReplyTargetId(noteId);
    setReplyDraft("");
  }

  return (
    <Card as="section" className="workflow-card">
      <PageHeader
        description={description}
        meta={
          <Badge tone="info">
            {totalComments} {totalComments === 1 ? "comment" : "comments"}
          </Badge>
        }
        title={title}
      />

      <form className="notes-form" onSubmit={(event) => void handleCreateNote(event)}>
        <label className="job-field">
          <span>Add comment</span>
          <textarea
            className="job-textarea notes-textarea"
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Share context, handoff details, or the next decision the team should see"
            value={draft}
          />
        </label>
        <label className="notes-toggle-row">
          <input
            checked={isInternal}
            onChange={(event) => setIsInternal(event.target.checked)}
            type="checkbox"
          />
          <span>
            Mark as internal discussion
            <small>
              Use this when the thread is only for recruiter coordination and should stay clearly flagged as internal.
            </small>
          </span>
        </label>
        <div className="notes-form-footer">
          <span className="line-item-meta">
            Comments are stored with author ownership and visible to your organization.
          </span>
          <Button disabled={isSubmitting || !draft.trim()} type="submit">
            {isSubmitting
              ? "Posting..."
              : isInternal
                ? "Start internal discussion"
                : "Post comment"}
          </Button>
        </div>
      </form>

      {error ? <div className="job-form-error">{error}</div> : null}

      {isLoading && notes.length === 0 ? (
        <div className="candidate-empty-note">Loading comments.</div>
      ) : notes.length === 0 ? (
        <div className="candidate-empty-note">
          No comments yet. Add the first team comment or start an internal discussion for this record.
        </div>
      ) : (
        <div className="notes-list">
          {notes.map((note) => (
            <NoteCard
              currentUserId={user?.id}
              isReplying={replyTargetId === note.id}
              isSubmittingReply={submittingReplyId === note.id}
              key={note.id}
              note={note}
              onReply={toggleReply}
              onReplyDraftChange={setReplyDraft}
              onReplySubmit={handleReplySubmit}
              replyDraft={replyDraft}
              replyTargetId={replyTargetId}
            />
          ))}
        </div>
      )}
    </Card>
  );
}
