import { describe, expect, it, jest } from "@jest/globals";
import { ApplicationStatus, JobStatus } from "@ai-powered-ats/db";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { ActivityService } from "../activity/activity.service";
import { ApplicationsService } from "./applications.service";

function mockResolved<T>(value: T) {
  return jest.fn<(...args: unknown[]) => Promise<T>>().mockResolvedValue(value);
}

function mockRejected(error: Error) {
  return jest.fn<(...args: unknown[]) => Promise<unknown>>().mockRejectedValue(error);
}

const now = new Date("2026-05-02T00:00:00.000Z");

const currentUser: AuthenticatedUser = {
  email: "recruiter@example.com",
  id: "user-a",
  name: "Recruiter",
  organizationId: "org-a",
  role: "RECRUITER",
  sessionId: "session-a",
};

const publishedJob = {
  createdAt: now,
  department: "Engineering",
  description: "Build the ATS.",
  employmentType: "FULL_TIME",
  experienceLevel: "Senior",
  id: "job-a",
  location: "Remote",
  organizationId: "org-a",
  preferredSkills: ["Prisma"],
  requiredSkills: ["TypeScript", "React"],
  slug: "senior-engineer",
  status: JobStatus.PUBLISHED,
  title: "Senior Engineer",
  updatedAt: now,
};

const candidate = {
  createdAt: now,
  email: "candidate@example.com",
  fullName: "Candidate Example",
  headline: "Full-stack engineer",
  id: "candidate-a",
  organizationId: "org-a",
  phone: "+1 555 0100",
  resumes: [],
  updatedAt: now,
};

function createApplicationDetail(status: ApplicationStatus = ApplicationStatus.APPLIED) {
  return {
    appliedAt: now,
    candidate,
    candidateId: candidate.id,
    gaps: [],
    hybridScore: null,
    id: "application-a",
    interviewKit: null,
    job: publishedJob,
    jobId: publishedJob.id,
    matchedSkills: [],
    missingSkills: [],
    recommendationSummary: null,
    recruiterEvaluationNotes: null,
    recruiterRating: null,
    recruiterSummary: null,
    score: null,
    scoreRecommendation: null,
    semanticScore: null,
    source: "Career site",
    status,
    strengths: [],
    updatedAt: now,
  };
}

function createApplicationsService(input: {
  activityService: ActivityService;
  bullMqProducerService?: Record<string, unknown>;
  emailService?: Record<string, unknown>;
  prisma: Record<string, unknown>;
}) {
  return new ApplicationsService(
    input.prisma as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    input.activityService,
    (input.emailService ?? {}) as never,
    (input.bullMqProducerService ?? {}) as never,
  );
}

function createActivityService(input: {
  notificationsService?: Record<string, unknown>;
  prisma?: Record<string, unknown>;
}) {
  return new ActivityService(
    (input.prisma ?? {}) as never,
    (input.notificationsService ?? {}) as never,
  );
}

describe("core recruiter-to-application flow", () => {
  it("creates a public application even when notification and queue side effects are degraded", async () => {
    const notificationsService = {
      createOrganizationNotificationRecords: mockRejected(new Error("Connection is closed.")),
    };
    const tx = {
      activityLog: {
        create: mockResolved({ id: "activity-a" }),
      },
      application: {
        create: mockResolved(createApplicationDetail()),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
      application: {
        findFirst: mockResolved(null),
      },
      candidate: {
        create: mockResolved(candidate),
        findFirst: mockResolved(null),
      },
      job: {
        findFirst: mockResolved(publishedJob),
      },
    };
    const service = createApplicationsService({
      activityService: createActivityService({ notificationsService }),
      bullMqProducerService: {
        enqueueEmbedding: mockRejected(new Error("Redis is not reachable")),
      },
      prisma,
    });

    const application = await service.applyToPublishedJob({
      email: candidate.email,
      fullName: candidate.fullName,
      headline: candidate.headline,
      jobId: publishedJob.id,
      phone: candidate.phone,
      source: "README smoke test",
    });

    expect(application.id).toBe("application-a");
    expect(application.candidate.email).toBe(candidate.email);
    expect(application.job.id).toBe(publishedJob.id);
    expect(tx.activityLog.create).toHaveBeenCalled();
    expect(notificationsService.createOrganizationNotificationRecords).toHaveBeenCalled();
  });

  it("lets recruiters review and advance applications when notifications are degraded", async () => {
    const notificationsService = {
      createOrganizationNotificationRecords: mockRejected(new Error("Connection is closed.")),
    };
    const activityService = createActivityService({ notificationsService });
    const reviewedApplication = {
      ...createApplicationDetail(),
      recruiterEvaluationNotes: "Strong screen.",
      recruiterRating: 4,
    };
    const screenedApplication = createApplicationDetail(ApplicationStatus.SCREENING);
    const tx = {
      activityLog: {
        create: mockResolved({ id: "activity-a" }),
      },
      application: {
        update: jest
          .fn<(...args: unknown[]) => Promise<unknown>>()
          .mockResolvedValueOnce(reviewedApplication)
          .mockResolvedValueOnce(screenedApplication),
      },
      user: {
        findUnique: mockResolved({
          email: currentUser.email,
          id: currentUser.id,
          name: currentUser.name,
          role: currentUser.role,
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
      application: {
        findFirst: jest
          .fn<(...args: unknown[]) => Promise<unknown>>()
          .mockResolvedValueOnce(createApplicationDetail())
          .mockResolvedValueOnce(createApplicationDetail()),
      },
    };
    const service = createApplicationsService({
      activityService,
      emailService: {
        sendApplicationStageUpdated: mockResolved(null),
      },
      prisma,
    });

    const review = await service.updateReview("application-a", currentUser, {
      recruiterEvaluationNotes: "Strong screen.",
      recruiterRating: 4,
    });
    const stage = await service.updateStage("application-a", currentUser, {
      status: ApplicationStatus.SCREENING,
    });

    expect(review.recruiterRating).toBe(4);
    expect(review.recruiterEvaluationNotes).toBe("Strong screen.");
    expect(stage.status).toBe(ApplicationStatus.SCREENING);
    expect(tx.activityLog.create).toHaveBeenCalledTimes(2);
    expect(notificationsService.createOrganizationNotificationRecords).toHaveBeenCalledTimes(2);
  });
});
