import { createHash, randomBytes } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { UserRole, type Organization, type Prisma, type User } from "@ai-powered-ats/db";
import { ActivityService } from "../activity/activity.service";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { BillingService } from "../billing/billing.service";
import { hashPassword } from "../auth/utils/password.util";
import { EmailService } from "../email/email.service";
import { PrismaService } from "../prisma/prisma.service";
import { QueueAnalyticsService } from "../queue/queue-analytics.service";
import { QueueAdminService } from "../queue/queue-admin.service";
import { UsersService, type SerializedUser } from "../users/users.service";
import { slugify } from "../utils/slugify";
import { AddOrganizationMemberDto } from "./dto/add-organization-member.dto";
import { AcceptOrganizationInvitationDto } from "./dto/accept-organization-invitation.dto";
import { CreateOrganizationDto } from "./dto/create-organization.dto";
import { TransferOrganizationOwnerDto } from "./dto/transfer-organization-owner.dto";
import { UpdateOrganizationMemberDto } from "./dto/update-organization-member.dto";
import { UpdateOrganizationSettingsDto } from "./dto/update-organization-settings.dto";

type PrismaClientLike = Prisma.TransactionClient | PrismaService;

export type SerializedOrganization = {
  id: string;
  name: string;
  slug: string;
  ownerId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SerializedOrganizationDetails = SerializedOrganization & {
  members: SerializedUser[];
  invitations: SerializedOrganizationInvitation[];
};

export type SerializedOrganizationInvitation = {
  id: string;
  email: string;
  role: UserRole;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  invitedById: string | null;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
};

type OrganizationInvitationRecord = {
  id: string;
  organizationId: string;
  email: string;
  role: UserRole;
  tokenHash: string;
  invitedById: string | null;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  acceptedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
};

type OrganizationOwnerRow = {
  ownerId: string | null;
};

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password12",
  "password123",
  "1234567890",
  "qwerty12345",
  "letmein123",
  "admin12345",
  "welcome123",
  "stackerme1",
]);

const RESERVED_ORGANIZATION_SLUGS = new Set([
  "admin",
  "api",
  "app",
  "auth",
  "billing",
  "dashboard",
  "help",
  "jobs",
  "login",
  "logout",
  "register",
  "settings",
  "support",
  "system",
]);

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
    private readonly activityService: ActivityService,
    private readonly usersService: UsersService,
    private readonly emailService: EmailService,
    private readonly queueAdminService: QueueAdminService,
    private readonly queueAnalyticsService: QueueAnalyticsService,
    private readonly billingService: BillingService,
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
      await transaction.$executeRaw`
        UPDATE "Organization"
        SET "ownerId" = ${owner.id}
        WHERE "id" = ${organization.id}
      `;
      const subscription = await this.billingService.ensureTrialSubscription(organization.id, transaction);

      return { organization, owner, subscription };
    });
    this.logger.log(`Organization ${result.organization.slug} created with owner ${result.owner.email}`);

    return {
      onboarding: this.buildOnboardingChecklist(),
      organization: this.serializeOrganization({
        ...result.organization,
        ownerId: result.owner.id,
      }),
      owner: this.usersService.toPublicUser(result.owner),
      subscription: this.serializeSubscriptionSummary(result.subscription),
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
  ) {
    const organization = await this.createOrganization(input, client);
    const subscription = await this.billingService.ensureTrialSubscription(organization.id, client);

    return { organization, subscription };
  }

  async checkSlugAvailability(value: unknown) {
    const normalizedSlug = this.normalizeSlug(value);
    const isReserved = RESERVED_ORGANIZATION_SLUGS.has(normalizedSlug);
    const existing = isReserved
      ? null
      : await this.prisma.organization.findUnique({
          where: { slug: normalizedSlug },
        });

    return {
      available: !isReserved && !existing,
      reserved: isReserved,
      slug: normalizedSlug,
      suggestion: isReserved || existing ? await this.suggestAvailableSlug(normalizedSlug) : normalizedSlug,
    };
  }

  async getOrganizationProfile(organizationId: string): Promise<SerializedOrganizationDetails> {
    const organization = await this.findOrganizationWithMembers(organizationId);
    const invitations = await this.findOrganizationInvitations(organizationId);

    return this.serializeOrganizationWithMembers(organization, invitations);
  }

  async getOrganizationProfileById(
    organizationId: string,
    currentOrganizationId: string,
  ): Promise<SerializedOrganizationDetails> {
    if (organizationId !== currentOrganizationId) {
      throw new ForbiddenException("You cannot access another organization");
    }

    const organization = await this.findOrganizationWithMembers(organizationId);
    const invitations = await this.findOrganizationInvitations(organizationId);

    return this.serializeOrganizationWithMembers(organization, invitations);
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
    await this.billingService.assertWithinLimit(organizationId, "users");
    const input = this.validateAddMemberInput(addOrganizationMemberDto);
    const existingUser = await this.usersService.findByEmail(input.email);

    if (existingUser?.organizationId === currentUser.organizationId) {
      throw new ConflictException("A user with that email already belongs to this organization");
    }

    if (existingUser && existingUser.organizationId !== currentUser.organizationId) {
      throw new ConflictException("That user already belongs to another organization");
    }

    const token = this.generateInvitationToken();
    const tokenHash = this.hashInvitationToken(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const invitation = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        UPDATE "OrganizationInvitation"
        SET "status" = 'REVOKED'::"OrganizationInvitationStatus",
            "revokedAt" = ${new Date()},
            "updatedAt" = ${new Date()}
        WHERE "organizationId" = ${organizationId}
          AND "email" = ${input.email}
          AND "status" = 'PENDING'::"OrganizationInvitationStatus"
      `;
      await tx.$executeRaw`
        INSERT INTO "OrganizationInvitation" (
          "id",
          "organizationId",
          "email",
          "role",
          "tokenHash",
          "invitedById",
          "expiresAt",
          "updatedAt"
        )
        VALUES (
          ${this.generateId()},
          ${organizationId},
          ${input.email},
          ${input.role}::"UserRole",
          ${tokenHash},
          ${currentUser.id},
          ${expiresAt},
          ${new Date()}
        )
      `;

      return this.findInvitationByTokenHash(tokenHash, tx);
    });
    await this.enqueueOrganizationMemberInvite({
      acceptUrl: this.getInvitationAcceptUrl(token),
      invitedByName: currentUser.name ?? null,
      organizationName: organization.name,
      recipientEmail: input.email,
      recipientName: input.name,
      role: input.role,
    });
    await this.activityService.logOrganizationMemberInvited({
      organizationId,
      actorId: currentUser.id,
      memberId: invitation?.id ?? "",
      memberEmail: input.email,
      memberName: input.name,
      role: input.role,
    });

    return {
      invitation: invitation ? this.serializeInvitation(invitation) : null,
      acceptUrl: this.getInvitationAcceptUrl(token),
    };
  }

  async acceptInvitation(acceptInvitationDto: AcceptOrganizationInvitationDto) {
    const input = this.validateAcceptInvitationInput(acceptInvitationDto);
    const tokenHash = this.hashInvitationToken(input.token);
    const invitation = await this.findInvitationByTokenHash(tokenHash);

    if (!invitation || invitation.status !== "PENDING") {
      throw new NotFoundException("Invitation not found");
    }

    if (invitation.expiresAt.getTime() < Date.now()) {
      await this.markInvitationExpired(invitation.id);
      throw new BadRequestException("Invitation has expired");
    }

    const existingUser = await this.usersService.findByEmail(invitation.email);

    if (existingUser) {
      throw new ConflictException("An account with that email already exists");
    }

    await this.billingService.assertWithinLimit(invitation.organizationId, "users");
    const passwordHash = await hashPassword(input.password);
    const user = await this.prisma.$transaction(async (tx) => {
      const createdUser = await this.usersService.create(
        {
          email: invitation.email,
          passwordHash,
          name: input.name,
          organizationId: invitation.organizationId,
          role: invitation.role,
        },
        tx,
      );

      await tx.$executeRaw`
        UPDATE "OrganizationInvitation"
        SET "status" = 'ACCEPTED'::"OrganizationInvitationStatus",
            "acceptedAt" = ${new Date()},
            "updatedAt" = ${new Date()}
        WHERE "id" = ${invitation.id}
      `;

      return createdUser;
    });

    return {
      member: this.usersService.toPublicUser(user),
    };
  }

  async listInvitations(currentUser: AuthenticatedUser) {
    const invitations = await this.findOrganizationInvitations(currentUser.organizationId);

    return invitations.map((invitation) => this.serializeInvitation(invitation));
  }

  async updateSettings(
    currentUser: AuthenticatedUser,
    updateOrganizationSettingsDto: UpdateOrganizationSettingsDto,
  ) {
    const updateData = await this.validateUpdateSettingsInput(
      updateOrganizationSettingsDto,
      currentUser.organizationId,
    );

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException("At least one organization setting must be provided");
    }

    const organization = await this.prisma.organization.update({
      where: { id: currentUser.organizationId },
      data: updateData,
    });

    return this.getOrganizationProfile(organization.id);
  }

  async updateMember(
    currentUser: AuthenticatedUser,
    userId: string,
    updateMemberDto: UpdateOrganizationMemberDto,
  ) {
    const existingUser = await this.usersService.findByIdInOrganization(
      this.requireString(userId, "userId"),
      currentUser.organizationId,
    );

    if (!existingUser) {
      throw new NotFoundException("User not found");
    }

    const ownerId = await this.resolveOwnerId(currentUser.organizationId);
    const updateData = this.validateUpdateMemberInput(updateMemberDto);

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException("At least one member field must be provided");
    }

    if (existingUser.id === ownerId && updateData.role !== undefined && updateData.role !== UserRole.ADMIN) {
      throw new ForbiddenException("Transfer ownership before changing the owner's admin role");
    }

    if (existingUser.id === currentUser.id && updateData.role !== undefined && updateData.role !== currentUser.role) {
      throw new ForbiddenException("Admins cannot change their own role");
    }

    if (existingUser.role === UserRole.ADMIN && updateData.role !== undefined && updateData.role !== UserRole.ADMIN) {
      await this.assertAnotherAdminExists(currentUser.organizationId, existingUser.id);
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

    return this.usersService.toPublicUser(updatedUser);
  }

  async removeMember(currentUser: AuthenticatedUser, userId: string) {
    const normalizedUserId = this.requireString(userId, "userId");

    if (normalizedUserId === currentUser.id) {
      throw new ForbiddenException("You cannot remove yourself");
    }

    const existingUser = await this.usersService.findByIdInOrganization(
      normalizedUserId,
      currentUser.organizationId,
    );

    if (!existingUser) {
      throw new NotFoundException("User not found");
    }

    const ownerId = await this.resolveOwnerId(currentUser.organizationId);

    if (existingUser.id === ownerId) {
      throw new ForbiddenException("Transfer ownership before removing the owner");
    }

    if (existingUser.role === UserRole.ADMIN) {
      await this.assertAnotherAdminExists(currentUser.organizationId, existingUser.id);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        UPDATE "AuthSession"
        SET "revokedAt" = ${new Date()}
        WHERE "userId" = ${existingUser.id} AND "revokedAt" IS NULL
      `;
      await tx.user.delete({
        where: { id: existingUser.id },
      });
    });

    return { ok: true };
  }

  async transferOwner(
    currentUser: AuthenticatedUser,
    transferOwnerDto: TransferOrganizationOwnerDto,
  ) {
    const currentOwnerId = await this.resolveOwnerId(currentUser.organizationId);

    if (currentOwnerId && currentOwnerId !== currentUser.id) {
      throw new ForbiddenException("Only the organization owner can transfer ownership");
    }

    const nextOwnerId = this.requireString(transferOwnerDto?.userId, "userId");
    const nextOwner = await this.usersService.findByIdInOrganization(
      nextOwnerId,
      currentUser.organizationId,
    );

    if (!nextOwner) {
      throw new NotFoundException("User not found");
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: nextOwner.id },
        data: { role: UserRole.ADMIN },
      });
      await tx.$executeRaw`
        UPDATE "Organization"
        SET "ownerId" = ${nextOwner.id}
        WHERE "id" = ${currentUser.organizationId}
      `;
    });

    return this.getOrganizationProfile(currentUser.organizationId);
  }

  async revokeInvitation(currentUser: AuthenticatedUser, invitationId: string) {
    const invitation = await this.findOrganizationInvitationById(
      currentUser.organizationId,
      this.requireString(invitationId, "invitationId"),
    );

    if (!invitation || invitation.status !== "PENDING") {
      throw new NotFoundException("Invitation not found");
    }

    await this.prisma.$executeRaw`
      UPDATE "OrganizationInvitation"
      SET "status" = 'REVOKED'::"OrganizationInvitationStatus",
          "revokedAt" = ${new Date()},
          "updatedAt" = ${new Date()}
      WHERE "id" = ${invitation.id}
    `;

    return { ok: true };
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

  private serializeOrganization(organization: Organization & { ownerId?: string | null }): SerializedOrganization {
    return {
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      ownerId: organization.ownerId ?? null,
      createdAt: organization.createdAt.toISOString(),
      updatedAt: organization.updatedAt.toISOString(),
    };
  }

  private serializeOrganizationWithMembers(
    organization: Organization & { users: User[]; ownerId?: string | null },
    invitations: OrganizationInvitationRecord[],
  ): SerializedOrganizationDetails {
    return {
      ...this.serializeOrganization(organization),
      members: organization.users.map((user) => this.usersService.toPublicUser(user)),
      invitations: invitations.map((invitation) => this.serializeInvitation(invitation)),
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
    };
  }

  private validateAcceptInvitationInput(acceptInvitationDto: AcceptOrganizationInvitationDto) {
    return {
      token: this.requireString(acceptInvitationDto?.token, "token", 16),
      name: this.optionalString(acceptInvitationDto?.name, "name", 2),
      password: this.validatePassword(acceptInvitationDto?.password),
    };
  }

  private async validateUpdateSettingsInput(
    updateOrganizationSettingsDto: UpdateOrganizationSettingsDto,
    organizationId: string,
  ) {
    const updateData: { name?: string; slug?: string } = {};

    if (updateOrganizationSettingsDto.name !== undefined) {
      updateData.name = this.requireString(updateOrganizationSettingsDto.name, "name", 2);
    }

    if (updateOrganizationSettingsDto.slug !== undefined) {
      const slug = slugify(this.requireString(updateOrganizationSettingsDto.slug, "slug", 2));
      if (RESERVED_ORGANIZATION_SLUGS.has(slug)) {
        throw new BadRequestException("That workspace URL is reserved. Try a more specific organization slug.");
      }

      const existing = await this.prisma.organization.findUnique({
        where: { slug },
      });

      if (existing && existing.id !== organizationId) {
        throw new ConflictException("That organization slug is already taken");
      }

      updateData.slug = slug;
    }

    return updateData;
  }

  private validateUpdateMemberInput(updateMemberDto: UpdateOrganizationMemberDto) {
    const updateData: { name?: string | null; role?: UserRole } = {};

    if (updateMemberDto.name !== undefined) {
      updateData.name = this.optionalString(updateMemberDto.name, "name", 2);
    }

    if (updateMemberDto.role !== undefined) {
      updateData.role = this.normalizeRole(updateMemberDto.role);
    }

    return updateData;
  }

  private async ensureUniqueSlug(baseSlug: string, client: PrismaClientLike) {
    if (!baseSlug || RESERVED_ORGANIZATION_SLUGS.has(baseSlug)) {
      throw new BadRequestException("That workspace URL is reserved. Try a more specific organization slug.");
    }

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
    const password = this.requireString(value, "password", 10);
    const normalizedPassword = password.toLowerCase();

    if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      throw new BadRequestException("password must include at least one letter and one number");
    }

    if (COMMON_PASSWORDS.has(normalizedPassword)) {
      throw new BadRequestException("password is too common");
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

  private generateId() {
    return randomBytes(16).toString("hex");
  }

  private generateInvitationToken() {
    return randomBytes(32).toString("base64url");
  }

  private hashInvitationToken(token: string) {
    return createHash("sha256").update(token).digest("hex");
  }

  private getAppLoginUrl() {
    return process.env.APP_BASE_URL?.trim() || "http://localhost:3000/login";
  }

  private getInvitationAcceptUrl(token: string) {
    const appBaseUrl = process.env.APP_BASE_URL?.trim() || "http://localhost:3000";

    return `${appBaseUrl}/accept-invitation?token=${encodeURIComponent(token)}`;
  }

  private async enqueueOrganizationMemberInvite(input: {
    acceptUrl: string;
    invitedByName: string | null;
    organizationName: string;
    recipientEmail: string;
    recipientName: string | null;
    role: UserRole;
  }) {
    await this.emailService.sendOrganizationMemberInvite({
      ...input,
      loginUrl: this.getAppLoginUrl(),
      temporaryPassword: null,
    });
  }

  private async resolveOwnerId(organizationId: string) {
    const rows = await this.prisma.$queryRaw<OrganizationOwnerRow[]>`
      SELECT "ownerId"
      FROM "Organization"
      WHERE "id" = ${organizationId}
      LIMIT 1
    `;

    return rows[0]?.ownerId ?? null;
  }

  private async assertAnotherAdminExists(organizationId: string, excludedUserId: string) {
    const adminCount = await this.prisma.user.count({
      where: {
        organizationId,
        role: UserRole.ADMIN,
        id: {
          not: excludedUserId,
        },
      },
    });

    if (adminCount === 0) {
      throw new ForbiddenException("At least one other admin must remain in the organization");
    }
  }

  private async findInvitationByTokenHash(
    tokenHash: string,
    client: PrismaClientLike = this.prisma,
  ) {
    const rows = await client.$queryRaw<OrganizationInvitationRecord[]>`
      SELECT
        "id",
        "organizationId",
        "email",
        "role",
        "tokenHash",
        "invitedById",
        "status",
        "acceptedAt",
        "revokedAt",
        "expiresAt",
        "createdAt"
      FROM "OrganizationInvitation"
      WHERE "tokenHash" = ${tokenHash}
      LIMIT 1
    `;

    return rows[0] ?? null;
  }

  private async findOrganizationInvitationById(organizationId: string, invitationId: string) {
    const rows = await this.prisma.$queryRaw<OrganizationInvitationRecord[]>`
      SELECT
        "id",
        "organizationId",
        "email",
        "role",
        "tokenHash",
        "invitedById",
        "status",
        "acceptedAt",
        "revokedAt",
        "expiresAt",
        "createdAt"
      FROM "OrganizationInvitation"
      WHERE "organizationId" = ${organizationId}
        AND "id" = ${invitationId}
      LIMIT 1
    `;

    return rows[0] ?? null;
  }

  private async findOrganizationInvitations(organizationId: string) {
    return this.prisma.$queryRaw<OrganizationInvitationRecord[]>`
      SELECT
        "id",
        "organizationId",
        "email",
        "role",
        "tokenHash",
        "invitedById",
        "status",
        "acceptedAt",
        "revokedAt",
        "expiresAt",
        "createdAt"
      FROM "OrganizationInvitation"
      WHERE "organizationId" = ${organizationId}
      ORDER BY "createdAt" DESC
    `;
  }

  private async markInvitationExpired(invitationId: string) {
    await this.prisma.$executeRaw`
      UPDATE "OrganizationInvitation"
      SET "status" = 'EXPIRED'::"OrganizationInvitationStatus",
          "updatedAt" = ${new Date()}
      WHERE "id" = ${invitationId}
    `;
  }

  private serializeInvitation(invitation: OrganizationInvitationRecord): SerializedOrganizationInvitation {
    return {
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      status: invitation.status,
      invitedById: invitation.invitedById,
      expiresAt: invitation.expiresAt.toISOString(),
      createdAt: invitation.createdAt.toISOString(),
      acceptedAt: invitation.acceptedAt?.toISOString() ?? null,
      revokedAt: invitation.revokedAt?.toISOString() ?? null,
    };
  }

  private normalizeSlug(value: unknown) {
    const slug = slugify(this.requireString(value, "slug", 2));

    if (slug.length < 2) {
      throw new BadRequestException("slug must be at least 2 characters long");
    }

    return slug;
  }

  private async suggestAvailableSlug(baseSlug: string) {
    let suffix = 2;

    while (suffix < 100) {
      const candidate = `${baseSlug}-${suffix}`;

      if (!RESERVED_ORGANIZATION_SLUGS.has(candidate)) {
        const existing = await this.prisma.organization.findUnique({ where: { slug: candidate } });

        if (!existing) {
          return candidate;
        }
      }

      suffix += 1;
    }

    return `${baseSlug}-${Date.now().toString(36)}`;
  }

  private buildOnboardingChecklist() {
    return [
      {
        id: "verify-email",
        label: "Verify your work email",
        completed: false,
      },
      {
        id: "create-job",
        label: "Create your first job",
        completed: false,
      },
      {
        id: "invite-team",
        label: "Invite a teammate",
        completed: false,
      },
      {
        id: "upload-candidate",
        label: "Add your first candidate",
        completed: false,
      },
    ];
  }

  private serializeSubscriptionSummary(subscription: {
    plan: string;
    status: string;
    trialEndsAt: Date | null;
  }) {
    return {
      plan: subscription.plan,
      status: subscription.status,
      trialEndsAt: subscription.trialEndsAt?.toISOString() ?? null,
    };
  }
}
