import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@ai-powered-ats/db";
import type { Note } from "@ai-powered-ats/db";

import { ActivityService } from "../activity/activity.service";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { PrismaService } from "../prisma/prisma.service";
import { CreateNoteDto } from "./dto/create-note.dto";
import { ListNotesDto } from "./dto/list-notes.dto";

const noteInclude = Prisma.validator<Prisma.NoteInclude>()({
  author: true,
});

type NoteRecord = Prisma.NoteGetPayload<{
  include: typeof noteInclude;
}>;

export type SerializedNote = {
  id: string;
  content: string;
  authorId: string;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    name: string | null;
    email: string;
    role: NoteRecord["author"]["role"];
  };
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
        author: {
          organizationId: currentUser.organizationId,
        },
        ...(filters.candidateId ? { candidateId: filters.candidateId } : {}),
        ...(filters.applicationId ? { applicationId: filters.applicationId } : {}),
      },
      include: noteInclude,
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

    if (!candidateId && !applicationId) {
      throw new BadRequestException("candidateId or applicationId is required");
    }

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

    const note = await this.prisma.$transaction(async (tx) => {
      const createdNote = await tx.note.create({
        data: {
          content: input.content,
          authorId: currentUser.id,
          candidateId,
          applicationId,
        },
        include: noteInclude,
      });

      await this.activityService.logNoteAdded(
        {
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

    return this.serializeNote(note);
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
    };
  }

  private normalizeOptionalId(value: unknown, fieldName: string) {
    if (value === undefined || value === null || value === "") {
      return undefined;
    }

    return this.requireString(value, fieldName, 1);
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

  private serializeNote(note: NoteRecord): SerializedNote {
    return {
      ...this.serializeBaseNote(note),
      author: {
        id: note.author.id,
        name: note.author.name,
        email: note.author.email,
        role: note.author.role,
      },
    };
  }

  private serializeBaseNote(note: Note): Omit<SerializedNote, "author"> {
    return {
      id: note.id,
      content: note.content,
      authorId: note.authorId,
      candidateId: note.candidateId,
      applicationId: note.applicationId,
      createdAt: note.createdAt.toISOString(),
      updatedAt: note.updatedAt.toISOString(),
    };
  }
}
