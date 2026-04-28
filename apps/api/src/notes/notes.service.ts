import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@ai-powered-ats/db";
import type { Note } from "@ai-powered-ats/db";

import { ActivityService } from "../activity/activity.service";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { PrismaService } from "../prisma/prisma.service";
import { CreateNoteDto } from "./dto/create-note.dto";
import { ListNotesDto } from "./dto/list-notes.dto";

const noteDetailArgs = Prisma.validator<Prisma.NoteDefaultArgs>()({
  include: {
    author: true,
  },
});

const noteThreadArgs = Prisma.validator<Prisma.NoteDefaultArgs>()({
  include: {
    author: true,
    replies: {
      include: {
        author: true,
      },
      orderBy: [{ createdAt: "asc" }, { updatedAt: "asc" }],
    },
  },
});

type NoteRecord = Prisma.NoteGetPayload<{
  include: typeof noteDetailArgs.include;
}>;

type NoteThreadRecord = Prisma.NoteGetPayload<typeof noteThreadArgs>;

type SerializedNoteAuthor = {
  id: string;
  name: string | null;
  email: string;
  role: NoteRecord["author"]["role"];
};

export type SerializedNoteReply = {
  id: string;
  content: string;
  authorId: string;
  candidateId: string | null;
  applicationId: string | null;
  parentId: string | null;
  isInternal: boolean;
  createdAt: string;
  updatedAt: string;
  author: SerializedNoteAuthor;
};

export type SerializedNote = SerializedNoteReply & {
  replies: SerializedNoteReply[];
};

@Injectable()
export class NotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: ActivityService,
  ) {}

  async listNotes(currentUser: AuthenticatedUser, listNotesDto: ListNotesDto) {
    const filters = this.validateListFilters(listNotesDto);

    if (filters.candidateId) {
      await this.findOrganizationCandidateOrFail(filters.candidateId, currentUser.organizationId);
    }

    if (filters.applicationId) {
      await this.findOrganizationApplicationOrFail(filters.applicationId, currentUser.organizationId);
    }

    const notes = await this.prisma.note.findMany({
      where: {
        ...this.buildOrganizationNoteWhere(currentUser.organizationId),
        parentId: null,
        ...(filters.candidateId ? { candidateId: filters.candidateId } : {}),
        ...(filters.applicationId ? { applicationId: filters.applicationId } : {}),
      },
      ...noteThreadArgs,
      orderBy: [
        { createdAt: "desc" },
        { updatedAt: "desc" },
      ],
    });

    return notes.map((note) => this.serializeNote(note));
  }

  async createNote(currentUser: AuthenticatedUser, createNoteDto: CreateNoteDto) {
    const input = this.validateCreateNoteInput(createNoteDto);
    let candidateId = input.candidateId ?? null;
    let applicationId = input.applicationId ?? null;
    let isInternal = input.isInternal;

    if (applicationId) {
      const application = await this.findOrganizationApplicationOrFail(
        applicationId,
        currentUser.organizationId,
      );

      if (candidateId && application.candidateId !== candidateId) {
        throw new BadRequestException(
          "candidateId must match the candidate attached to the selected application",
        );
      }

      candidateId = application.candidateId;
      applicationId = application.id;
    }

    if (candidateId) {
      await this.findOrganizationCandidateOrFail(candidateId, currentUser.organizationId);
    }

    let parentId: string | null = null;

    if (input.parentId) {
      const parentNote = await this.findOrganizationNoteOrFail(input.parentId, currentUser.organizationId);

      if (parentNote.parentId) {
        throw new BadRequestException("Replies can only be added to top-level comments");
      }

      if (candidateId && parentNote.candidateId !== candidateId) {
        throw new BadRequestException("candidateId must match the parent comment candidate");
      }

      if (applicationId && parentNote.applicationId !== applicationId) {
        throw new BadRequestException("applicationId must match the parent comment application");
      }

      candidateId = candidateId ?? parentNote.candidateId;
      applicationId = applicationId ?? parentNote.applicationId;
      isInternal = parentNote.isInternal;
      parentId = parentNote.id;
    }

    if (!candidateId && !applicationId) {
      throw new BadRequestException("candidateId or applicationId is required");
    }

    const note = await this.prisma.$transaction(async (tx) => {
      const createdNote = await tx.note.create({
        data: {
          content: input.content,
          authorId: currentUser.id,
          candidateId,
          applicationId,
          parentId,
          isInternal,
        },
        ...noteDetailArgs,
      });

      await this.activityService.logNoteAdded(
        {
          organizationId: currentUser.organizationId,
          actorId: currentUser.id,
          candidateId,
          applicationId,
          notePreview: this.buildNotePreview(input.content),
          scope: applicationId ? "APPLICATION" : "CANDIDATE",
        },
        tx,
      );

      return createdNote;
    });

    return this.serializeStandaloneNote(note);
  }

  private validateListFilters(listNotesDto: ListNotesDto) {
    return {
      candidateId: this.normalizeOptionalId(listNotesDto?.candidateId, "candidateId"),
      applicationId: this.normalizeOptionalId(listNotesDto?.applicationId, "applicationId"),
    };
  }

  private validateCreateNoteInput(createNoteDto: CreateNoteDto) {
    return {
      content: this.requireString(createNoteDto?.content, "content", 2),
      candidateId: this.normalizeOptionalId(createNoteDto?.candidateId, "candidateId"),
      applicationId: this.normalizeOptionalId(createNoteDto?.applicationId, "applicationId"),
      parentId: this.normalizeOptionalId(createNoteDto?.parentId, "parentId"),
      isInternal: this.normalizeOptionalBoolean(createNoteDto?.isInternal, "isInternal"),
    };
  }

  private normalizeOptionalId(value: unknown, fieldName: string) {
    if (value === undefined || value === null || value === "") {
      return undefined;
    }

    return this.requireString(value, fieldName, 1);
  }

  private normalizeOptionalBoolean(value: unknown, fieldName: string) {
    if (value === undefined || value === null) {
      return false;
    }

    if (typeof value !== "boolean") {
      throw new BadRequestException(`${fieldName} must be a boolean`);
    }

    return value;
  }

  private requireString(value: unknown, fieldName: string, minLength = 1) {
    if (typeof value !== "string") {
      throw new BadRequestException(`${fieldName} is required`);
    }

    const normalized = value.trim();

    if (normalized.length < minLength) {
      throw new BadRequestException(
        `${fieldName} must be at least ${minLength} characters long`,
      );
    }

    return normalized;
  }

  private buildNotePreview(content: string) {
    if (content.length <= 120) {
      return content;
    }

    return `${content.slice(0, 117)}...`;
  }

  private async findOrganizationCandidateOrFail(id: string, organizationId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!candidate) {
      throw new NotFoundException("Candidate not found");
    }

    return candidate;
  }

  private async findOrganizationApplicationOrFail(id: string, organizationId: string) {
    const application = await this.prisma.application.findFirst({
      where: {
        id,
        candidate: {
          organizationId,
        },
        job: {
          organizationId,
        },
      },
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    return application;
  }

  private async findOrganizationNoteOrFail(id: string, organizationId: string) {
    const note = await this.prisma.note.findFirst({
      where: {
        id,
        ...this.buildOrganizationNoteWhere(organizationId),
      },
      ...noteDetailArgs,
    });

    if (!note) {
      throw new NotFoundException("Comment not found");
    }

    return note;
  }

  private buildOrganizationNoteWhere(organizationId: string): Prisma.NoteWhereInput {
    return {
      author: {
        organizationId,
      },
      OR: [
        {
          candidate: {
            organizationId,
          },
        },
        {
          application: {
            candidate: {
              organizationId,
            },
            job: {
              organizationId,
            },
          },
        },
      ],
    };
  }

  private serializeNote(note: NoteThreadRecord): SerializedNote {
    return {
      ...this.serializeReply(note),
      replies: note.replies.map((reply) => this.serializeReply(reply)),
    };
  }

  private serializeStandaloneNote(note: NoteRecord): SerializedNote {
    return {
      ...this.serializeReply(note),
      replies: [],
    };
  }

  private serializeReply(note: NoteRecord): SerializedNoteReply {
    return {
      ...this.serializeBaseNote(note),
      author: this.serializeAuthor(note),
    };
  }

  private serializeAuthor(note: NoteRecord): SerializedNoteAuthor {
    return {
      id: note.author.id,
      name: note.author.name,
      email: note.author.email,
      role: note.author.role,
    };
  }

  private serializeBaseNote(note: Note): Omit<SerializedNoteReply, "author"> {
    return {
      id: note.id,
      content: note.content,
      authorId: note.authorId,
      candidateId: note.candidateId,
      applicationId: note.applicationId,
      parentId: note.parentId,
      isInternal: note.isInternal,
      createdAt: note.createdAt.toISOString(),
      updatedAt: note.updatedAt.toISOString(),
    };
  }
}
