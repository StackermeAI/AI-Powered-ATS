import { ForbiddenException } from "@nestjs/common";
import { describe, expect, it, jest } from "@jest/globals";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { OrganizationsService } from "./organizations.service";

const currentUser: AuthenticatedUser = {
  email: "admin@example.com",
  id: "admin-a",
  name: "Admin A",
  organizationId: "org-a",
  role: "ADMIN",
  sessionId: "session-a",
};

function mockResolved<T>(value: T) {
  return jest.fn<(...args: unknown[]) => Promise<T>>().mockResolvedValue(value);
}

function createService(input?: {
  prisma?: Record<string, unknown>;
  usersService?: Record<string, unknown>;
}) {
  return new OrganizationsService(
    (input?.prisma ?? {}) as never,
    {} as never,
    (input?.usersService ?? {}) as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
}

describe("organization management controls", () => {
  it("does not let an admin remove themselves", async () => {
    const service = createService();

    await expect(service.removeMember(currentUser, currentUser.id)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("only lets the current owner transfer ownership", async () => {
    const prisma = {
      $queryRaw: mockResolved([{ ownerId: "owner-a" }]),
    };
    const service = createService({ prisma });

    await expect(service.transferOwner(currentUser, { userId: "admin-b" })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("requires ownership transfer before demoting the owner admin role", async () => {
    const prisma = {
      $queryRaw: mockResolved([{ ownerId: "owner-a" }]),
      user: {
        update: jest.fn(),
      },
    };
    const usersService = {
      findByIdInOrganization: mockResolved({
        createdAt: new Date(),
        email: "owner@example.com",
        id: "owner-a",
        name: "Owner",
        organizationId: currentUser.organizationId,
        passwordHash: "hash",
        role: "ADMIN",
        updatedAt: new Date(),
      }),
    };
    const service = createService({ prisma, usersService });

    await expect(
      service.updateMember(currentUser, "owner-a", { role: "RECRUITER" }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
