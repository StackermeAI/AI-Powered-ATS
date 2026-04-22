import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { UserRole, type Prisma, type User } from "@ai-powered-ats/db";

import { ActivityService } from "../activity/activity.service";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { PrismaService } from "../prisma/prisma.service";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { UpdateUserDto } from "./dto/update-user.dto";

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: ActivityService,
  ) {}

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

  async findByIdInOrganization(
    id: string,
    organizationId: string,
    client: PrismaClientLike = this.prisma,
  ): Promise<User | null> {
    return client.user.findFirst({
      where: {
        id,
        organizationId,
      },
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

  async getOrganizationUserProfile(id: string, organizationId: string) {
    const user = await this.findByIdInOrganization(id, organizationId);

    if (!user) {
      throw new NotFoundException("User not found");
    }

    return this.toPublicUser(user);
  }

  async updateOwnProfile(currentUser: AuthenticatedUser, updateProfileDto: UpdateProfileDto) {
    const updateData = this.buildProfileUpdate(updateProfileDto);

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException("At least one profile field must be provided");
    }

    const user = await this.prisma.user.update({
      where: { id: currentUser.id },
      data: updateData,
    });

    return this.toPublicUser(user);
  }

  async updateUserAsAdmin(
    id: string,
    currentUser: AuthenticatedUser,
    updateUserDto: UpdateUserDto,
  ) {
    const existingUser = await this.findByIdInOrganization(id, currentUser.organizationId);

    if (!existingUser) {
      throw new NotFoundException("User not found");
    }

    const updateData = this.buildAdminUpdate(updateUserDto);

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException("At least one user field must be provided");
    }

    if (id === currentUser.id && updateData.role !== undefined && updateData.role !== currentUser.role) {
      throw new ForbiddenException("Admins cannot change their own role");
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: existingUser.id },
      data: updateData,
    });
    await this.activityService.logUserUpdated({
      organizationId: currentUser.organizationId,
      actorId: currentUser.id,
      targetUserId: updatedUser.id,
      targetUserEmail: updatedUser.email,
      targetUserName: updatedUser.name,
      changedFields: Object.keys(updateData),
      previousRole: existingUser.role,
      nextRole: updatedUser.role,
    });

    return this.toPublicUser(updatedUser);
  }

  private buildProfileUpdate(updateProfileDto: UpdateProfileDto) {
    const updateData: { name?: string | null } = {};

    if (updateProfileDto.name !== undefined) {
      updateData.name = this.normalizeOptionalName(updateProfileDto.name);
    }

    return updateData;
  }

  private buildAdminUpdate(updateUserDto: UpdateUserDto) {
    const updateData: { name?: string | null; role?: UserRole } = {};

    if (updateUserDto.name !== undefined) {
      updateData.name = this.normalizeOptionalName(updateUserDto.name);
    }

    if (updateUserDto.role !== undefined) {
      updateData.role = this.normalizeRole(updateUserDto.role);
    }

    return updateData;
  }

  private normalizeOptionalName(value: unknown) {
    if (value === null) {
      return null;
    }

    if (typeof value !== "string") {
      throw new BadRequestException("name must be a string");
    }

    const normalized = value.trim();

    if (normalized.length === 0) {
      return null;
    }

    if (normalized.length < 2 || normalized.length > 100) {
      throw new BadRequestException("name must be between 2 and 100 characters long");
    }

    return normalized;
  }

  private normalizeRole(value: unknown) {
    if (typeof value !== "string") {
      throw new BadRequestException("role must be a string");
    }

    if (!Object.values(UserRole).includes(value as UserRole)) {
      throw new BadRequestException("role must be a valid user role");
    }

    return value as UserRole;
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
