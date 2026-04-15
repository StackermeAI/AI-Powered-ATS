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
import { signJwt } from "./utils/jwt.util";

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

  private buildAuthResponse(user: User) {
    return {
      accessToken: signJwt(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          organizationId: user.organizationId,
          name: user.name,
        },
        process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET,
        process.env.JWT_EXPIRES_IN ?? DEFAULT_JWT_EXPIRES_IN,
      ),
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
