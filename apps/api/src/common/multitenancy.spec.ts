import { NotFoundException } from "@nestjs/common";
import { describe, expect, it, jest } from "@jest/globals";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { ApplicationsService } from "../applications/applications.service";
import { CandidatesService } from "../candidates/candidates.service";
import { JobsService } from "../jobs/jobs.service";
import { NotesService } from "../notes/notes.service";
import { UploadsService } from "../uploads/uploads.service";

const currentUser: AuthenticatedUser = {
  id: "user-a",
  sessionId: "session-a",
  email: "recruiter-a@example.com",
  role: "RECRUITER",
  organizationId: "org-a",
  name: "Recruiter A",
};

function mockResolved<T>(value: T) {
  return jest.fn<(...args: unknown[]) => Promise<T>>().mockResolvedValue(value);
}

function createJobsService(prisma: Record<string, unknown>) {
  return new JobsService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
}

function createCandidatesService(prisma: Record<string, unknown>) {
  return new CandidatesService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
}

function createApplicationsService(prisma: Record<string, unknown>) {
  return new ApplicationsService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
}

function createNotesService(prisma: Record<string, unknown>) {
  return new NotesService(prisma as never, {} as never);
}

function createUploadsService(prisma: Record<string, unknown>) {
  return new UploadsService(prisma as never, {} as never, {} as never, {} as never);
}

describe("multi-tenancy boundaries", () => {
  it("does not read jobs outside the current organization", async () => {
    const prisma = {
      job: {
        findFirst: mockResolved(null),
      },
    };
    const service = createJobsService(prisma);

    await expect(service.getJobById("job-other", currentUser)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.job.findFirst).toHaveBeenCalledWith({
      where: {
        id: "job-other",
        organizationId: currentUser.organizationId,
      },
    });
  });

  it("does not read candidates outside the current organization", async () => {
    const prisma = {
      candidate: {
        findFirst: mockResolved(null),
      },
    };
    const service = createCandidatesService(prisma);

    await expect(service.getCandidateById("candidate-other", currentUser)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.candidate.findFirst).toHaveBeenCalledWith({
      where: {
        id: "candidate-other",
        organizationId: currentUser.organizationId,
      },
      include: {
        resumes: {
          orderBy: [
            { isCurrent: "desc" },
            { version: "desc" },
            { createdAt: "desc" },
          ],
        },
      },
    });
  });

  it("does not read applications unless both candidate and job belong to the current organization", async () => {
    const prisma = {
      application: {
        findFirst: mockResolved(null),
      },
    };
    const service = createApplicationsService(prisma);

    await expect(service.getApplicationById("application-other", currentUser)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.application.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "application-other",
          candidate: {
            organizationId: currentUser.organizationId,
          },
          job: {
            organizationId: currentUser.organizationId,
          },
        },
      }),
    );
  });

  it("does not list applications by cross-organization filters", async () => {
    const prisma = {
      application: {
        findMany: mockResolved([]),
      },
    };
    const service = createApplicationsService(prisma);

    await service.listApplications(currentUser, {
      jobId: "job-other",
      candidateId: "candidate-other",
    });

    expect(prisma.application.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          jobId: "job-other",
          candidateId: "candidate-other",
          candidate: {
            organizationId: currentUser.organizationId,
          },
          job: {
            organizationId: currentUser.organizationId,
          },
        },
      }),
    );
  });

  it("does not list notes for a candidate outside the current organization", async () => {
    const prisma = {
      candidate: {
        findFirst: mockResolved(null),
      },
      note: {
        findMany: jest.fn(),
      },
    };
    const service = createNotesService(prisma);

    await expect(service.listNotes(currentUser, { candidateId: "candidate-other" })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.candidate.findFirst).toHaveBeenCalledWith({
      where: {
        id: "candidate-other",
        organizationId: currentUser.organizationId,
      },
    });
    expect(prisma.note.findMany).not.toHaveBeenCalled();
  });

  it("scopes unfiltered note lists to notes attached to current-organization records", async () => {
    const prisma = {
      note: {
        findMany: mockResolved([]),
      },
    };
    const service = createNotesService(prisma);

    await service.listNotes(currentUser, {});

    expect(prisma.note.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          author: {
            organizationId: currentUser.organizationId,
          },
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
        }),
      }),
    );
  });

  it("does not read resume files outside the current organization", async () => {
    const prisma = {
      resume: {
        findFirst: mockResolved(null),
      },
    };
    const service = createUploadsService(prisma);

    await expect(service.downloadResumeFile("resume-other", currentUser)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.resume.findFirst).toHaveBeenCalledWith({
      where: {
        id: "resume-other",
        candidate: {
          organizationId: currentUser.organizationId,
        },
      },
      include: {
        candidate: true,
      },
    });
  });
});
