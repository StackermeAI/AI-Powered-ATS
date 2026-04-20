import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import {
  ActivityLogType,
  ActivityLogVisibility,
  ApplicationStatus,
  Prisma,
} from "@ai-powered-ats/db";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { PrismaService } from "../prisma/prisma.service";
import { ListActivityLogsDto } from "./dto/list-activity-logs.dto";

const activityLogInclude = Prisma.validator<Prisma.ActivityLogInclude>()({
  actor: true,
});

type ActivityLogWriter = Prisma.TransactionClient | PrismaService;

type ActivityLogRecord = Prisma.ActivityLogGetPayload<{
  include: typeof activityLogInclude;
}>;

export type SerializedActivityLogActor = {
  id: string;
  name: string | null;
  email: string;
  role: NonNullable<ActivityLogRecord["actor"]>["role"];
} | null;

export type SerializedActivityLog =
  | {
      id: string;
      type: "CANDIDATE_ADDED";
      visibility: "RECRUITER_VISIBLE";
      actor: SerializedActivityLogActor;
      candidateId: string | null;
      applicationId: string | null;
      createdAt: string;
      metadata: {
        candidateName: string;
        candidateEmail: string;
      };
    }
  | {
      id: string;
      type: "APPLICATION_STAGE_CHANGED";
      visibility: "RECRUITER_VISIBLE";
      actor: SerializedActivityLogActor;
      candidateId: string | null;
      applicationId: string | null;
      createdAt: string;
      metadata: {
        candidateName: string;
        jobTitle: string;
        fromStatus: ApplicationStatus;
        toStatus: ApplicationStatus;
      };
    }
  | {
      id: string;
      type: "APPLICATION_REVIEW_UPDATED";
      visibility: "RECRUITER_VISIBLE";
      actor: SerializedActivityLogActor;
      candidateId: string | null;
      applicationId: string | null;
      createdAt: string;
      metadata: {
        candidateName: string;
        jobTitle: string;
        recruiterRating: number | null;
        hasEvaluationNotes: boolean;
      };
    }
  | {
      id: string;
      type: "NOTE_ADDED";
      visibility: "RECRUITER_VISIBLE";
      actor: SerializedActivityLogActor;
      candidateId: string | null;
      applicationId: string | null;
      createdAt: string;
      metadata: {
        notePreview: string;
        scope: "CANDIDATE" | "APPLICATION";
      };
    };

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async listActivityLogs(
    currentUser: AuthenticatedUser,
    listActivityLogsDto: ListActivityLogsDto,
  ): Promise<SerializedActivityLog[]> {
    const filters = this.validateListFilters(listActivityLogsDto);
    let applicationCandidateId: string | null = null;

    if (filters.candidateId) {
      await this.findOrganizationCandidateOrFail(filters.candidateId, currentUser.organizationId);
    }

    if (filters.applicationId) {
      const application = await this.findOrganizationApplicationOrFail(
        filters.applicationId,
        currentUser.organizationId,
      );
      applicationCandidateId = application.candidateId;
    }

    if (filters.candidateId && applicationCandidateId && applicationCandidateId !== filters.candidateId) {
      throw new BadRequestException(
        "candidateId must match the candidate attached to the selected application",
      );
    }

    const activityLogs = await this.prisma.activityLog.findMany({
      where: {
        ...(filters.candidateId ? { candidateId: filters.candidateId } : {}),
        ...(filters.applicationId ? { applicationId: filters.applicationId } : {}),
        OR: [
          {
            candidate: {
              organizationId: currentUser.organizationId,
            },
          },
          {
            application: {
              candidate: {
                organizationId: currentUser.organizationId,
              },
              job: {
                organizationId: currentUser.organizationId,
              },
            },
          },
        ],
      },
      include: activityLogInclude,
      orderBy: [{ createdAt: "desc" }],
    });

    return activityLogs.map((activityLog) => this.serializeActivityLog(activityLog));
  }

  async logCandidateAdded(
    input: {
      actorId: string | null;
      candidateId: string;
      candidateName: string;
      candidateEmail: string;
    },
    prismaClient: ActivityLogWriter = this.prisma,
  ): Promise<void> {
    await prismaClient.activityLog.create({
      data: {
        type: ActivityLogType.CANDIDATE_ADDED,
        visibility: ActivityLogVisibility.RECRUITER_VISIBLE,
        actorId: input.actorId,
        candidateId: input.candidateId,
        metadata: {
          candidateName: input.candidateName,
          candidateEmail: input.candidateEmail,
        },
      },
    });
  }

  async logApplicationStageChanged(
    input: {
      actorId: string | null;
      candidateId: string;
      applicationId: string;
      candidateName: string;
      jobTitle: string;
      fromStatus: ApplicationStatus;
      toStatus: ApplicationStatus;
    },
    prismaClient: ActivityLogWriter = this.prisma,
  ): Promise<void> {
    await prismaClient.activityLog.create({
      data: {
        type: ActivityLogType.APPLICATION_STAGE_CHANGED,
        visibility: ActivityLogVisibility.RECRUITER_VISIBLE,
        actorId: input.actorId,
        candidateId: input.candidateId,
        applicationId: input.applicationId,
        metadata: {
          candidateName: input.candidateName,
          jobTitle: input.jobTitle,
          fromStatus: input.fromStatus,
          toStatus: input.toStatus,
        },
      },
    });
  }

  async logApplicationReviewUpdated(
    input: {
      actorId: string | null;
      candidateId: string;
      applicationId: string;
      candidateName: string;
      jobTitle: string;
      recruiterRating: number | null;
      hasEvaluationNotes: boolean;
    },
    prismaClient: ActivityLogWriter = this.prisma,
  ): Promise<void> {
    await prismaClient.activityLog.create({
      data: {
        type: ActivityLogType.APPLICATION_REVIEW_UPDATED,
        visibility: ActivityLogVisibility.RECRUITER_VISIBLE,
        actorId: input.actorId,
        candidateId: input.candidateId,
        applicationId: input.applicationId,
        metadata: {
          candidateName: input.candidateName,
          jobTitle: input.jobTitle,
          recruiterRating: input.recruiterRating,
          hasEvaluationNotes: input.hasEvaluationNotes,
        },
      },
    });
  }

  async logNoteAdded(
    input: {
      actorId: string | null;
      candidateId: string | null;
      applicationId: string | null;
      notePreview: string;
      scope: "CANDIDATE" | "APPLICATION";
    },
    prismaClient: ActivityLogWriter = this.prisma,
  ): Promise<void> {
    await prismaClient.activityLog.create({
      data: {
        type: ActivityLogType.NOTE_ADDED,
        visibility: ActivityLogVisibility.RECRUITER_VISIBLE,
        actorId: input.actorId,
        candidateId: input.candidateId,
        applicationId: input.applicationId,
        metadata: {
          notePreview: input.notePreview,
          scope: input.scope,
        },
      },
    });
  }

  private validateListFilters(listActivityLogsDto: ListActivityLogsDto) {
    const filters = {
      candidateId: this.normalizeOptionalId(listActivityLogsDto?.candidateId, "candidateId"),
      applicationId: this.normalizeOptionalId(listActivityLogsDto?.applicationId, "applicationId"),
    };

    if (!filters.candidateId && !filters.applicationId) {
      throw new BadRequestException("candidateId or applicationId is required");
    }

    return filters;
  }

  private normalizeOptionalId(value: unknown, fieldName: string) {
    if (value === undefined || value === null || value === "") {
      return undefined;
    }

    if (typeof value !== "string" || value.trim().length === 0) {
      throw new BadRequestException(`${fieldName} is required`);
    }

    return value.trim();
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

  private serializeActivityLog(activityLog: ActivityLogRecord): SerializedActivityLog {
    const baseActivityLog = {
      id: activityLog.id,
      visibility: activityLog.visibility,
      actor: this.serializeActor(activityLog),
      candidateId: activityLog.candidateId,
      applicationId: activityLog.applicationId,
      createdAt: activityLog.createdAt.toISOString(),
    } as const;

    switch (activityLog.type) {
      case ActivityLogType.CANDIDATE_ADDED: {
        const metadata = this.getMetadataRecord(activityLog.metadata);

        return {
          ...baseActivityLog,
          type: "CANDIDATE_ADDED",
          metadata: {
            candidateName: this.readString(metadata, "candidateName", "Candidate"),
            candidateEmail: this.readString(metadata, "candidateEmail", ""),
          },
        };
      }
      case ActivityLogType.APPLICATION_STAGE_CHANGED: {
        const metadata = this.getMetadataRecord(activityLog.metadata);

        return {
          ...baseActivityLog,
          type: "APPLICATION_STAGE_CHANGED",
          metadata: {
            candidateName: this.readString(metadata, "candidateName", "Candidate"),
            jobTitle: this.readString(metadata, "jobTitle", "Role"),
            fromStatus: this.readStatus(metadata, "fromStatus"),
            toStatus: this.readStatus(metadata, "toStatus"),
          },
        };
      }
      case ActivityLogType.APPLICATION_REVIEW_UPDATED: {
        const metadata = this.getMetadataRecord(activityLog.metadata);

        return {
          ...baseActivityLog,
          type: "APPLICATION_REVIEW_UPDATED",
          metadata: {
            candidateName: this.readString(metadata, "candidateName", "Candidate"),
            jobTitle: this.readString(metadata, "jobTitle", "Role"),
            recruiterRating: this.readOptionalRating(metadata, "recruiterRating"),
            hasEvaluationNotes: this.readBoolean(metadata, "hasEvaluationNotes"),
          },
        };
      }
      case ActivityLogType.NOTE_ADDED: {
        const metadata = this.getMetadataRecord(activityLog.metadata);

        return {
          ...baseActivityLog,
          type: "NOTE_ADDED",
          metadata: {
            notePreview: this.readString(metadata, "notePreview", "Added recruiter note"),
            scope: this.readScope(metadata),
          },
        };
      }
      default:
        throw new BadRequestException("Unsupported activity log type");
    }
  }

  private serializeActor(activityLog: ActivityLogRecord): SerializedActivityLogActor {
    if (!activityLog.actor) {
      return null;
    }

    return {
      id: activityLog.actor.id,
      name: activityLog.actor.name,
      email: activityLog.actor.email,
      role: activityLog.actor.role,
    };
  }

  private getMetadataRecord(metadata: Prisma.JsonValue) {
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      return {} as Record<string, unknown>;
    }

    return metadata as Record<string, unknown>;
  }

  private readString(metadata: Record<string, unknown>, key: string, fallback: string) {
    const value = metadata[key];

    return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
  }

  private readStatus(metadata: Record<string, unknown>, key: string): ApplicationStatus {
    const value = metadata[key];

    if (typeof value === "string" && Object.values(ApplicationStatus).includes(value as ApplicationStatus)) {
      return value as ApplicationStatus;
    }

    return ApplicationStatus.APPLIED;
  }

  private readOptionalRating(metadata: Record<string, unknown>, key: string): number | null {
    const value = metadata[key];

    if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5) {
      return value;
    }

    return null;
  }

  private readBoolean(metadata: Record<string, unknown>, key: string) {
    return metadata[key] === true;
  }

  private readScope(metadata: Record<string, unknown>): "CANDIDATE" | "APPLICATION" {
    return metadata.scope === "APPLICATION" ? "APPLICATION" : "CANDIDATE";
  }
}
