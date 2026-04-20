import type {
  CreateNoteInput,
  ListNotesInput,
  Note,
  NoteAuthor,
  NoteDetail,
  NoteReply,
} from "../../../packages/types/src/application";

export type { CreateNoteInput, ListNotesInput, Note, NoteAuthor, NoteDetail, NoteReply };

const noteDateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatNoteDate(timestamp: string) {
  return noteDateFormatter.format(new Date(timestamp));
}

export function formatNoteRelativeTime(timestamp: string) {
  const deltaMs = Date.now() - new Date(timestamp).getTime();
  const minutes = Math.floor(deltaMs / (1000 * 60));

  if (minutes < 1) {
    return "just now";
  }

  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `${days}d ago`;
  }

  return formatNoteDate(timestamp);
}
