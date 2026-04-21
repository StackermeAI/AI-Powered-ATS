import { randomBytes } from "node:crypto";

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { UserRole, type Organization, type Prisma, type User } from "@ai-powered-ats/db";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { hashPassword } from "../auth/utils/password.util";
import { PrismaService } from "../prisma/prisma.service";
import { QueueAnalyticsService } from "../queue/queue-analytics.service";
import { BullMqProducerService } from "../queue/bullmq-producer.service";
import { QueueAdminService } from "../queue/queue-admin.service";
import { UsersService, type SerializedUser } from "../users/users.service";
import { slugify } from "../utils/slugify";
import { AddOrganizationMemberDto } from "./dto/add-organization-member.dto";
import { CreateOrganizationDto } from "./dto/create-organization.dto";

type PrismaClientLike = Prisma.TransactionClient | PrismaService;

export type SerializedOrganization = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
};

export type SerializedOrganizationDetails = SerializedOrganization & {
  members: SerializedUser[];
};

export type SerializedOrganizationJobFailureList = {
  jobs: Awaited<ReturnType<QueueAdminService["listFailedJobs"]>>["jobs"];
  total: number;
};

export type SerializedOrganizationAnalyticsSnapshot =
  Awaited<ReturnType<QueueAnalyticsService["getOrganizationAnalyticsSnapshot"]>>;

@Injectable()
export class OrganizationsService {
  private readonly logger = new Logger(OrganizationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly bullMqProducerService: BullMqProducerService,
    private readonly queueAdminService: QueueAdminService,
    private readonly queueAnalyticsService: QueueAnalyticsService,
  ) {}

  async createOrganizationWithOwner(createOrganizationDto: CreateOrganizationDto) {
    const input = this.validateCreateOrganizationInput(createOrganizationDto);
    const existingUser = await this.usersService.findByEmail(input.ownerEmail);

    if (existingUser) {
      throw new ConflictException("An account with that email already exists");
    }

    const passwordHash = await hashPassword(input.ownerPassword);
    const result = await this.prisma.$transaction(async (transaction) => {
      const organization = await this.createOrganization(
        {
          name: input.name,
          slug: input.slug,
        },
        transaction,
      );

      const owner = await this.usersService.create(
        {
          email: input.ownerEmail,
          passwordHash,
          name: input.ownerName,
          organizationId: organization.id,
          role: UserRole.ADMIN,
        },
        transaction,
      );

      return { organization, owner };
    });

    return {
      organization: this.serializeOrganization(result.organization),
      owner: this.usersService.toPublicUser(result.owner),
    };
  }

  async createOrganization(
    input: {
      name: string;
      slug?: string;
    },
    client: PrismaClientLike = this.prisma,
  ): Promise<Organization> {
    const name = input.name.trim();
    const slugBase = slugify(input.slug ?? name);
    const slug = await this.ensureUniqueSlug(slugBase, client);

    return client.organization.create({
      data: {
        name,
        slug,
      },
    });
  }

  async createForRegistration(
    input: {
      name: string;
      slug?: string;
    },
    client: PrismaClientLike = this.prisma,
  ): Promise<Organization> {
    return this.createOrganization(input, client);
  }

  async getOrganizationProfile(organizationId: string): Promise<SerializedOrganizationDetails> {
    const organization = await this.findOrganizationWithMembers(organizationId);

    return this.serializeOrganizationWithMembers(organization);
  }

  async getOrganizationProfileById(
    organizationId: string,
    currentOrganizationId: string,
  ): Promise<SerializedOrganizationDetails> {
    if (organizationId !== currentOrganizationId) {
      throw new ForbiddenException("You cannot access another organization");
    }

    const organization = await this.findOrganizationWithMembers(organizationId);

    return this.serializeOrganizationWithMembers(organization);
  }

  async addMember(currentUser: AuthenticatedUser, addOrganizationMemberDto: AddOrganizationMemberDto) {
    return this.addMemberToOrganization(
      currentUser.organizationId,
      currentUser,
      addOrganizationMemberDto,
    );
  }

  async listBackgroundJobFailures(
    organizationId: string,
    currentUser: AuthenticatedUser,
    limit?: number,
  ): Promise<SerializedOrganizationJobFailureList> {
    if (organizationId !== currentUser.organizationId) {
      throw new ForbiddenException("You cannot access another organization");
    }

    return this.queueAdminService.listFailedJobs(limit);
  }

  async getOrganizationAnalyticsSnapshot(
    organizationId: string,
    currentUser: AuthenticatedUser,
  ): Promise<SerializedOrganizationAnalyticsSnapshot> {
    if (organizationId !== currentUser.organizationId) {
      throw new ForbiddenException("You cannot access another organization");
    }

    return this.queueAnalyticsService.getOrganizationAnalyticsSnapshot(organizationId);
  }

  async addMemberToOrganization(
    organizationId: string,
    currentUser: AuthenticatedUser,
    addOrganizationMemberDto: AddOrganizationMemberDto,
  ) {
    if (organizationId !== currentUser.organizationId) {
      throw new ForbiddenException("You cannot manage another organization");
    }

    const organization = await this.findOrganizationById(organizationId);
    const input = this.validateAddMemberInput(addOrganizationMemberDto);
    const existingUser = await this.usersService.findByEmail(input.email);

    if (existingUser?.organizationId === currentUser.organizationId) {
      throw new ConflictException("A user with that email already belongs to this organization");
    }

    if (existingUser && existingUser.organizationId !== currentUser.organizationId) {
      throw new ConflictException("That user already belongs to another organization");
    }

    const temporaryPassword = input.password ?? this.generateTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    const member = await this.usersService.create({
      email: input.email,
      passwordHash,
      name: input.name,
      organizationId,
      role: input.role,
    });
    await this.enqueueOrganizationMemberInvite({
      invitedByName: currentUser.name ?? null,
      organizationName: organization.name,
      recipientEmail: member.email,
      recipientName: member.name,
      role: member.role,
      temporaryPassword: input.password ? null : temporaryPassword,
    });

    return {
      member: this.usersService.toPublicUser(member),
      temporaryPassword: input.password ? undefined : temporaryPassword,
    };
  }

  private async findOrganizationById(organizationId: string): Promise<Organization> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!organization) {
      throw new NotFoundException("Organization not found");
    }

    return organization;
  }

  private async findOrganizationWithMembers(organizationId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        users: {
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    if (!organization) {
      throw new NotFoundException("Organization not found");
    }

    return organization;
  }

  private serializeOrganization(organization: Organization): SerializedOrganization {
    return {
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      createdAt: organization.createdAt.toISOString(),
      updatedAt: organization.updatedAt.toISOString(),
    };
  }

  private serializeOrganizationWithMembers(
    organization: Organization & { users: User[] },
  ): SerializedOrganizationDetails {
    return {
      ...this.serializeOrganization(organization),
      members: organization.users.map((user) => this.usersService.toPublicUser(user)),
    };
  }

  private validateCreateOrganizationInput(createOrganizationDto: CreateOrganizationDto) {
    return {
      name: this.requireString(createOrganizationDto?.name, "name", 2),
      slug: this.optionalString(createOrganizationDto?.slug, "slug", 2) ?? undefined,
      ownerName: this.optionalString(createOrganizationDto?.ownerName, "ownerName", 2),
      ownerEmail: this.normalizeEmail(createOrganizationDto?.ownerEmail),
      ownerPassword: this.validatePassword(createOrganizationDto?.ownerPassword),
    };
  }

  private validateAddMemberInput(addOrganizationMemberDto: AddOrganizationMemberDto) {
    return {
      name: this.optionalString(addOrganizationMemberDto?.name, "name", 2),
      email: this.normalizeEmail(addOrganizationMemberDto?.email),
      role: addOrganizationMemberDto?.role
        ? this.normalizeRole(addOrganizationMemberDto.role)
        : UserRole.RECRUITER,
      password:
        addOrganizationMemberDto?.password === undefined
          ? undefined
          : this.validatePassword(addOrganizationMemberDto.password),
    };
  }

  private async ensureUniqueSlug(baseSlug: string, client: PrismaClientLike) {
    let candidate = baseSlug;
    let suffix = 2;

    while (await client.organization.findUnique({ where: { slug: candidate } })) {
      candidate = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  private normalizeEmail(value: unknown) {
    const email = this.requireString(value, "email", 5).toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException("email must be a valid email address");
    }

    return email;
  }

  private validatePassword(value: unknown) {
    const password = this.requireString(value, "password", 8);

    if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      throw new BadRequestException("password must include at least one letter and one number");
    }

    return password;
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

  private optionalString(value: unknown, fieldName: string, minLength = 1) {
    if (value === undefined || value === null || value === "") {
      return null;
    }

    return this.requireString(value, fieldName, minLength);
  }

  private generateTemporaryPassword() {
    return `Temp${randomBytes(4).toString("hex")}9`;
  }

  private getAppLoginUrl() {
    return process.env.APP_BASE_URL?.trim() || "http://localhost:3000/login";
  }

  private async enqueueOrganizationMemberInvite(input: {
    invitedByName: string | null;
    organizationName: string;
    recipientEmail: string;
    recipientName: string | null;
    role: UserRole;
    temporaryPassword: string | null;
  }) {
    try {
      await this.bullMqProducerService.enqueueEmail({
        to: input.recipientEmail,
        subject: `You've been invited to ${input.organizationName}`,
        template: "organization-member-invite",
        payload: {
          invitedByName: input.invitedByName,
          loginUrl: this.getAppLoginUrl(),
          organizationName: input.organizationName,
          recipientName: input.recipientName,
          role: input.role,
          temporaryPassword: input.temporaryPassword,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      this.logger.warn(
        `Unable to enqueue organization member invite email for ${input.recipientEmail}: ${message}`,
      );
    }
  }
}
