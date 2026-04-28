import { randomUUID } from "node:crypto";

import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { UserRole, type User } from "@ai-powered-ats/db";

import { OrganizationsService } from "../organizations/organizations.service";
import { PrismaService } from "../prisma/prisma.service";
import { UsersService } from "../users/users.service";
import { DEFAULT_JWT_EXPIRES_IN, DEFAULT_JWT_SECRET } from "./auth.constants";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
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

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly organizationsService: OrganizationsService,
  ) {}

  async register(registerDto: RegisterDto) {
    const input = this.validateRegisterInput(registerDto);
    const existingUser = await this.usersService.findByEmail(input.email);

    if (existingUser) {
      throw new ConflictException("An account with that email already exists");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.prisma.$transaction(async (transaction) => {
      const organization = await this.organizationsService.createForRegistration(
        {
          name: input.organizationName,
          slug: input.organizationSlug,
        },
        transaction,
      );

      return this.usersService.create(
        {
          email: input.email,
          passwordHash,
          name: input.name,
          organizationId: organization.id,
          role: UserRole.ADMIN,
        },
        transaction,
      );
    });

    return this.buildAuthResponse(user);
  }

  async login(loginDto: LoginDto) {
    const input = this.validateLoginInput(loginDto);
    const user = await this.usersService.findByEmail(input.email);

    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new UnauthorizedException("Invalid email or password");
    }

    return this.buildAuthResponse(user);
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
        passwordHash: session.passwordHash,
        role: session.role,
        organizationId: session.organizationId,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      },
    };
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
    const password = this.requireString(value, "password", 8);

    if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      throw new BadRequestException("password must include at least one letter and one number");
    }

    return password;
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
