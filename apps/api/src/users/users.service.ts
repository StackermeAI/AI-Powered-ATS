import { Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma, User, UserRole } from "@ai-powered-ats/db";

import { PrismaService } from "../prisma/prisma.service";

type PrismaClientLike = Prisma.TransactionClient | PrismaService;

export type SerializedUser = {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  organizationId: string;
  createdAt: string;
  updatedAt: string;
};

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string, client: PrismaClientLike = this.prisma): Promise<User | null> {
    return client.user.findUnique({
      where: { email },
    });
  }

  async findById(id: string, client: PrismaClientLike = this.prisma): Promise<User | null> {
    return client.user.findUnique({
      where: { id },
    });
  }

  async create(
    input: {
      email: string;
      passwordHash: string;
      name?: string | null;
      organizationId: string;
      role?: UserRole;
    },
    client: PrismaClientLike = this.prisma,
  ): Promise<User> {
    return client.user.create({
      data: {
        email: input.email,
        passwordHash: input.passwordHash,
        name: input.name ?? null,
        organizationId: input.organizationId,
        role: input.role,
      },
    });
  }

  async getProfile(id: string) {
    const user = await this.findById(id);

    if (!user) {
      throw new NotFoundException("User not found");
    }

    return this.toPublicUser(user);
  }

  toPublicUser(user: User): SerializedUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }
}
