import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, jest } from "@jest/globals";
import { Prisma } from "@ai-powered-ats/db";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { UploadsService } from "./uploads.service";

const currentUser: AuthenticatedUser = {
  email: "recruiter@example.com",
  id: "user-a",
  name: "Recruiter",
  organizationId: "org-a",
  role: "RECRUITER",
  sessionId: "session-a",
};

function mockResolved<T>(value: T) {
  return jest.fn<(...args: unknown[]) => Promise<T>>().mockResolvedValue(value);
}

function createPendingResume() {
  return {
    applicationId: "application-a",
    candidate: {
      organizationId: currentUser.organizationId,
    },
    candidateId: "candidate-a",
    createdAt: new Date("2026-04-28T00:00:00.000Z"),
    extractedText: null,
    fileName: "resume.pdf",
    fileSizeBytes: 128,
    fileUrl: "/api/uploads/resumes/resume-a/file",
    id: "resume-a",
    isCurrent: true,
    mimeType: "application/pdf",
    parsedData: {
      _meta: {
        completedAt: null,
        error: null,
        startedAt: null,
        status: "PENDING_UPLOAD",
      },
    } satisfies Prisma.JsonObject,
    storagePath: "ats/organizations/org-a/candidates/candidate-a/applications/application-a/resumes/resume-a.pdf",
    version: 1,
  };
}

function createUploadsService(input: {
  metadata: { contentLength: number | null; contentType: string | null };
  resume?: ReturnType<typeof createPendingResume>;
}) {
  const resume = input.resume ?? createPendingResume();
  const prisma = {
    resume: {
      findFirst: mockResolved(resume),
      update: mockResolved({
        ...resume,
        parsedData: {
          _meta: {
            completedAt: null,
            error: null,
            startedAt: null,
            status: "QUEUED",
          },
        },
      }),
    },
  };
  const storage = {
    getObjectMetadata: mockResolved(input.metadata),
  };
  const producer = {
    enqueueResumeParse: mockResolved(undefined),
  };
  const service = new UploadsService(prisma as never, storage as never, producer as never, {} as never);

  return { prisma, producer, service, storage };
}

function createSignedPlanService() {
  const application = {
    id: "application-a",
    candidateId: "candidate-a",
    candidate: {
      organizationId: currentUser.organizationId,
    },
  };
  const createdResume = createPendingResume();
  const transaction = jest.fn(async (callback: (tx: unknown) => Promise<unknown>) =>
    callback({
      candidate: {
        update: mockResolved(application.candidate),
      },
      resume: {
        create: mockResolved(createdResume),
        findFirst: mockResolved(null),
        updateMany: mockResolved({ count: 0 }),
      },
    }),
  );
  const prisma = {
    $transaction: transaction,
    application: {
      findFirst: mockResolved(application),
    },
    resume: {
      deleteMany: mockResolved({ count: 0 }),
    },
  };
  const storage = {
    createSignedUploadTarget: mockResolved({
      expiresAt: "2026-04-28T00:15:00.000Z",
      headers: {
        "Content-Type": "application/pdf",
      },
      method: "PUT",
      url: "https://example.com/resume.pdf",
    }),
    getProvider: jest.fn(() => "s3"),
    buildResumeObjectKey: jest.fn(() => createdResume.storagePath),
  };
  const billing = {
    assertWithinLimit: mockResolved(undefined),
  };
  const producer = {
    enqueueResumeParse: mockResolved(undefined),
  };
  const service = new UploadsService(prisma as never, storage as never, producer as never, billing as never);

  return { service };
}

describe("production signed resume uploads", () => {
  it("returns the public completion endpoint for public signed uploads", async () => {
    const { service } = createSignedPlanService();

    const result = await service.createPublicApplicationSignedUpload("application-a", {
      fileName: "resume.pdf",
      fileSizeBytes: 128,
      mimeType: "application/pdf",
    });

    expect(result.completeUrl).toBe("/api/uploads/public/resumes/resume-a/complete");
  });

  it("returns the authenticated completion endpoint for recruiter signed uploads", async () => {
    const { service } = createSignedPlanService();

    const result = await service.createApplicationSignedUpload(currentUser, "application-a", {
      fileName: "resume.pdf",
      fileSizeBytes: 128,
      mimeType: "application/pdf",
    });

    expect(result.completeUrl).toBe("/api/uploads/resumes/resume-a/complete");
  });

  it("verifies the stored object before queueing resume parsing", async () => {
    const { prisma, producer, service, storage } = createUploadsService({
      metadata: {
        contentLength: 128,
        contentType: "application/pdf",
      },
    });

    const result = await service.completeSignedResumeUpload("resume-a", currentUser);

    expect(storage.getObjectMetadata).toHaveBeenCalledWith(
      "ats/organizations/org-a/candidates/candidate-a/applications/application-a/resumes/resume-a.pdf",
    );
    expect(prisma.resume.update).toHaveBeenCalledWith({
      where: { id: "resume-a" },
      data: expect.objectContaining({
        parsedData: expect.objectContaining({
          _meta: expect.objectContaining({
            status: "QUEUED",
          }),
        }),
      }),
    });
    expect(producer.enqueueResumeParse).toHaveBeenCalledWith({ resumeId: "resume-a" });
    expect(result.parseStatus).toBe("QUEUED");
  });

  it("rejects signed uploads when the S3 object metadata does not match the plan", async () => {
    const { prisma, producer, service } = createUploadsService({
      metadata: {
        contentLength: 999,
        contentType: "application/pdf",
      },
    });

    await expect(service.completeSignedResumeUpload("resume-a", currentUser)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.resume.update).not.toHaveBeenCalled();
    expect(producer.enqueueResumeParse).not.toHaveBeenCalled();
  });
});
