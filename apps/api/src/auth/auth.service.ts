import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { UserRole, type User } from "@ai-powered-ats/db";
import { OrganizationsService } from "../organizations/organizations.service";
import { EmailService } from "../email/email.service";
import { PrismaService } from "../prisma/prisma.service";
import { UsersService } from "../users/users.service";
import { DEFAULT_JWT_EXPIRES_IN, DEFAULT_JWT_SECRET } from "./auth.constants";
import { LoginDto } from "./dto/login.dto";
import { ConfirmPasswordResetDto } from "./dto/confirm-password-reset.dto";
import { RegisterDto } from "./dto/register.dto";
import { RequestPasswordResetDto } from "./dto/request-password-reset.dto";
import { VerifyEmailDto } from "./dto/verify-email.dto";
import { hashPassword, verifyPassword } from "./utils/password.util";
import { parseJwtExpiresInSeconds, signJwt } from "./utils/jwt.util";

type ValidatedRegisterInput = {
  email: string;
  password: string;
  name: string | null;
  organizationName: string;
  organizationSlug?: string;
};

type ValidatedLoginInput = {
  email: string;
  password: string;
};

type SessionRecord = {
  id: string;
  user: User;
};

type SecurityTokenType = "EMAIL_VERIFICATION" | "PASSWORD_RESET";

type SecurityTokenRecord = {
  id: string;
  userId: string;
  email: string;
  name: string | null;
  expiresAt: Date;
  consumedAt: Date | null;
};

type LoginAttemptBucket = {
  count: number;
  lockedUntil: number | null;
  resetAt: number;
};

const loginAttemptBuckets = new Map<string, LoginAttemptBucket>();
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

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly organizationsService: OrganizationsService,
    private readonly emailService: EmailService,
  ) {}

  async register(registerDto: RegisterDto) {
    const input = this.validateRegisterInput(registerDto);
    const existingUser = await this.usersService.findByEmail(input.email);

    if (existingUser) {
      throw new ConflictException("An account with that email already exists");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.prisma.$transaction(async (transaction) => {
      const { organization, subscription } = await this.organizationsService.createForRegistration(
        {
          name: input.organizationName,
          slug: input.organizationSlug,
        },
        transaction,
      );

      const createdUser = await this.usersService.create(
        {
          email: input.email,
          passwordHash,
          name: input.name,
          organizationId: organization.id,
          role: UserRole.ADMIN,
        },
        transaction,
      );

      await transaction.$executeRaw`
        UPDATE "Organization"
        SET "ownerId" = ${createdUser.id}
        WHERE "id" = ${organization.id}
      `;

      return { organization, subscription, user: createdUser };
    });
    await this.sendEmailVerification(user.user);
    this.logger.log(`Registered new organization owner account for ${user.user.email}`);

    return {
      onboarding: [
        { id: "verify-email", label: "Verify your work email", completed: false },
        { id: "create-job", label: "Create your first job", completed: false },
        { id: "invite-team", label: "Invite a teammate", completed: false },
        { id: "upload-candidate", label: "Add your first candidate", completed: false },
      ],
      organization: {
        id: user.organization.id,
        name: user.organization.name,
        slug: user.organization.slug,
      },
      requiresEmailVerification: this.isEmailVerificationRequired(),
      subscription: {
        plan: user.subscription.plan,
        status: user.subscription.status,
        trialEndsAt: user.subscription.trialEndsAt?.toISOString() ?? null,
      },
      user: this.buildSessionResponse(user.user).user,
    };
  }

  async login(loginDto: LoginDto) {
    const input = this.validateLoginInput(loginDto);
    this.assertLoginNotLocked(input.email);
    const user = await this.usersService.findByEmail(input.email);

    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      this.recordFailedLogin(input.email);
      this.logger.warn(`Failed login attempt for ${input.email}`);
      throw new UnauthorizedException("Invalid email or password");
    }

    if (this.isEmailVerificationRequired() && !(await this.isUserEmailVerified(user.id))) {
      this.logger.warn(`Blocked login for unverified email ${input.email}`);
      throw new UnauthorizedException("Please verify your email before signing in");
    }

    this.clearFailedLogin(input.email);
    this.logger.log(`Successful login for ${user.email}`);

    return this.buildAuthResponse(user);
  }

  async requestPasswordReset(requestPasswordResetDto: RequestPasswordResetDto) {
    const email = this.normalizeEmail(requestPasswordResetDto?.email);
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      return { ok: true };
    }

    const token = await this.createSecurityToken(user.id, "PASSWORD_RESET", 60);
    await this.emailService.sendPasswordReset({
      recipientEmail: user.email,
      recipientName: user.name,
      resetUrl: this.buildAppUrl(`/reset-password?token=${encodeURIComponent(token)}`),
    });

    return { ok: true };
  }

  async confirmPasswordReset(confirmPasswordResetDto: ConfirmPasswordResetDto) {
    const token = this.requireString(confirmPasswordResetDto?.token, "token", 16);
    const password = this.validatePassword(confirmPasswordResetDto?.password);
    const tokenRecord = await this.findValidSecurityToken(token, "PASSWORD_RESET");

    if (!tokenRecord) {
      throw new BadRequestException("Password reset token is invalid or expired");
    }

    const passwordHash = await hashPassword(password);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: { passwordHash },
      });
      await tx.$executeRaw`
        UPDATE "SecurityToken"
        SET "consumedAt" = ${new Date()}
        WHERE "id" = ${tokenRecord.id}
      `;
      await tx.$executeRaw`
        UPDATE "AuthSession"
        SET "revokedAt" = ${new Date()}
        WHERE "userId" = ${tokenRecord.userId} AND "revokedAt" IS NULL
      `;
    });
    this.logger.log(`Password reset completed for ${tokenRecord.email}`);

    return { ok: true };
  }

  async verifyEmail(verifyEmailDto: VerifyEmailDto) {
    const token = this.requireString(verifyEmailDto?.token, "token", 16);
    const tokenRecord = await this.findValidSecurityToken(token, "EMAIL_VERIFICATION");

    if (!tokenRecord) {
      throw new BadRequestException("Email verification token is invalid or expired");
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        UPDATE "User"
        SET "emailVerifiedAt" = ${new Date()}
        WHERE "id" = ${tokenRecord.userId}
      `;
      await tx.$executeRaw`
        UPDATE "SecurityToken"
        SET "consumedAt" = ${new Date()}
        WHERE "id" = ${tokenRecord.id}
      `;
    });
    this.logger.log(`Email verified for ${tokenRecord.email}`);

    return { ok: true };
  }

  async resendEmailVerification(userId: string) {
    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    if (await this.isUserEmailVerified(user.id)) {
      return { ok: true };
    }

    await this.sendEmailVerification(user);

    return { ok: true };
  }

  async getSession(sessionId: string, userId: string) {
    const session = await this.findActiveSession(sessionId, userId);

    if (!session) {
      throw new UnauthorizedException("Session is no longer active");
    }

    return this.buildSessionResponse(session.user);
  }

  async refreshSession(sessionId: string, userId: string) {
    const session = await this.findActiveSession(sessionId, userId);

    if (!session) {
      throw new UnauthorizedException("Session is no longer active");
    }

    const expiresIn = process.env.JWT_EXPIRES_IN ?? DEFAULT_JWT_EXPIRES_IN;
    const expiresAt = new Date(Date.now() + parseJwtExpiresInSeconds(expiresIn) * 1000);

    await this.prisma.$executeRaw`
      UPDATE "AuthSession"
      SET "expiresAt" = ${expiresAt}
      WHERE "id" = ${session.id}
    `;

    return {
      accessToken: this.signSessionToken(session.user, session.id, expiresIn),
      user: this.buildSessionResponse(session.user).user,
    };
  }

  async revokeSession(sessionId: string | null) {
    if (!sessionId) {
      return;
    }

    await this.prisma.$executeRaw`
      UPDATE "AuthSession"
      SET "revokedAt" = ${new Date()}
      WHERE "id" = ${sessionId} AND "revokedAt" IS NULL
    `;
    this.logger.log(`Revoked auth session ${sessionId}`);
  }

  async listActiveSessions(userId: string) {
    const sessions = await this.prisma.$queryRaw<Array<{
      id: string;
      createdAt: Date;
      expiresAt: Date;
    }>>`
      SELECT "id", "createdAt", "expiresAt"
      FROM "AuthSession"
      WHERE "userId" = ${userId}
        AND "revokedAt" IS NULL
        AND "expiresAt" > ${new Date()}
      ORDER BY "createdAt" DESC
    `;

    return {
      sessions: sessions.map((session) => ({
        id: session.id,
        createdAt: session.createdAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
      })),
    };
  }

  async revokeOtherSessions(userId: string, currentSessionId: string) {
    await this.prisma.$executeRaw`
      UPDATE "AuthSession"
      SET "revokedAt" = ${new Date()}
      WHERE "userId" = ${userId}
        AND "id" <> ${currentSessionId}
        AND "revokedAt" IS NULL
    `;
    this.logger.log(`Revoked other sessions for user ${userId}`);

    return { ok: true };
  }

  private async buildAuthResponse(user: User) {
    const expiresIn = process.env.JWT_EXPIRES_IN ?? DEFAULT_JWT_EXPIRES_IN;
    const sessionId = randomUUID();

    await this.prisma.$executeRaw`
      INSERT INTO "AuthSession" ("id", "userId", "expiresAt")
      VALUES (${sessionId}, ${user.id}, ${new Date(Date.now() + parseJwtExpiresInSeconds(expiresIn) * 1000)})
    `;

    return {
      accessToken: this.signSessionToken(user, sessionId, expiresIn),
      user: this.buildSessionResponse(user).user,
    };
  }

  private async findActiveSession(sessionId: string, userId: string): Promise<SessionRecord | null> {
    const sessions = await this.prisma.$queryRaw<Array<{
      sessionId: string;
      userId: string;
      name: string | null;
      email: string;
      emailVerifiedAt: Date | null;
      passwordHash: string | null;
      role: UserRole;
      organizationId: string;
      createdAt: Date;
      updatedAt: Date;
    }>>`
      SELECT
        "AuthSession"."id" AS "sessionId",
        "User"."id" AS "userId",
        "User"."name",
        "User"."email",
        "User"."emailVerifiedAt",
        "User"."passwordHash",
        "User"."role",
        "User"."organizationId",
        "User"."createdAt",
        "User"."updatedAt"
      FROM "AuthSession"
      INNER JOIN "User" ON "User"."id" = "AuthSession"."userId"
      WHERE "AuthSession"."id" = ${sessionId}
        AND "AuthSession"."userId" = ${userId}
        AND "AuthSession"."revokedAt" IS NULL
        AND "AuthSession"."expiresAt" > ${new Date()}
      LIMIT 1
    `;
    const session = sessions[0];

    if (!session) {
      return null;
    }

    return {
      id: session.sessionId,
      user: {
        id: session.userId,
        name: session.name,
        email: session.email,
        emailVerifiedAt: session.emailVerifiedAt,
        passwordHash: session.passwordHash,
        role: session.role,
        organizationId: session.organizationId,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      },
    };
  }

  private async sendEmailVerification(user: User) {
    const token = await this.createSecurityToken(user.id, "EMAIL_VERIFICATION", 24 * 60);

    await this.emailService.sendEmailVerification({
      recipientEmail: user.email,
      recipientName: user.name,
      verificationUrl: this.buildAppUrl(`/verify-email?token=${encodeURIComponent(token)}`),
    });
  }

  private async createSecurityToken(userId: string, type: SecurityTokenType, ttlMinutes: number) {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = this.hashToken(token);
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    await this.prisma.$executeRaw`
      UPDATE "SecurityToken"
      SET "consumedAt" = ${new Date()}
      WHERE "userId" = ${userId}
        AND "type" = ${type}::"SecurityTokenType"
        AND "consumedAt" IS NULL
    `;
    await this.prisma.$executeRaw`
      INSERT INTO "SecurityToken" ("id", "userId", "tokenHash", "type", "expiresAt")
      VALUES (${randomUUID()}, ${userId}, ${tokenHash}, ${type}::"SecurityTokenType", ${expiresAt})
    `;

    return token;
  }

  private async findValidSecurityToken(token: string, type: SecurityTokenType) {
    const rows = await this.prisma.$queryRaw<SecurityTokenRecord[]>`
      SELECT
        "SecurityToken"."id",
        "SecurityToken"."userId",
        "SecurityToken"."expiresAt",
        "SecurityToken"."consumedAt",
        "User"."email",
        "User"."name"
      FROM "SecurityToken"
      INNER JOIN "User" ON "User"."id" = "SecurityToken"."userId"
      WHERE "SecurityToken"."tokenHash" = ${this.hashToken(token)}
        AND "SecurityToken"."type" = ${type}::"SecurityTokenType"
        AND "SecurityToken"."consumedAt" IS NULL
        AND "SecurityToken"."expiresAt" > ${new Date()}
      LIMIT 1
    `;

    return rows[0] ?? null;
  }

  private async isUserEmailVerified(userId: string) {
    const rows = await this.prisma.$queryRaw<Array<{ emailVerifiedAt: Date | null }>>`
      SELECT "emailVerifiedAt"
      FROM "User"
      WHERE "id" = ${userId}
      LIMIT 1
    `;

    return Boolean(rows[0]?.emailVerifiedAt);
  }

  private hashToken(token: string) {
    return createHash("sha256").update(token).digest("hex");
  }

  private buildAppUrl(path: string) {
    const baseUrl = process.env.APP_BASE_URL?.trim() || process.env.WEB_ORIGIN?.trim() || "http://localhost:3000";

    return `${baseUrl}${path}`;
  }

  private isEmailVerificationRequired() {
    return process.env.REQUIRE_EMAIL_VERIFICATION === "true";
  }

  private signSessionToken(user: User, sessionId: string, expiresIn: string) {
    return signJwt(
      {
        sub: user.id,
        sessionId,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
        name: user.name,
      },
      process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET,
      expiresIn,
    );
  }

  private buildSessionResponse(user: User) {
    return {
      user: this.usersService.toPublicUser(user),
    };
  }

  private validateRegisterInput(registerDto: RegisterDto): ValidatedRegisterInput {
    const email = this.normalizeEmail(registerDto?.email);
    const password = this.validatePassword(registerDto?.password);
    const organizationName = this.requireString(registerDto?.organizationName, "organizationName", 2);
    const organizationSlug = this.optionalString(registerDto?.organizationSlug, "organizationSlug");
    const name = this.optionalString(registerDto?.name, "name", 2);

    return {
      email,
      password,
      name,
      organizationName,
      organizationSlug: organizationSlug ?? undefined,
    };
  }

  private validateLoginInput(loginDto: LoginDto): ValidatedLoginInput {
    return {
      email: this.normalizeEmail(loginDto?.email),
      password: this.requireString(loginDto?.password, "password", 8),
    };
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

  private assertLoginNotLocked(email: string) {
    const bucket = loginAttemptBuckets.get(email);

    if (!bucket?.lockedUntil) {
      return;
    }

    if (bucket.lockedUntil > Date.now()) {
      throw new UnauthorizedException("Invalid email or password");
    }

    loginAttemptBuckets.delete(email);
  }

  private recordFailedLogin(email: string) {
    const now = Date.now();
    const resetAt = now + 10 * 60 * 1000;
    const existing = loginAttemptBuckets.get(email);
    const bucket =
      existing && existing.resetAt > now
        ? existing
        : {
            count: 0,
            lockedUntil: null,
            resetAt,
          };

    bucket.count += 1;
    bucket.resetAt = resetAt;

    if (bucket.count >= 5) {
      bucket.lockedUntil = now + 10 * 60 * 1000;
    }

    loginAttemptBuckets.set(email, bucket);
  }

  private clearFailedLogin(email: string) {
    loginAttemptBuckets.delete(email);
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
}
