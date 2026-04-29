import { Body, Controller, Get, Post, Req, Res, UnauthorizedException } from "@nestjs/common";
import { Public } from "../common/decorators/public.decorator";
import { AuthService } from "./auth.service";
import { clearAuthCookie, getAuthCookie, setAuthCookie } from "./auth-cookie.util";
import { LoginDto } from "./dto/login.dto";
import { ConfirmPasswordResetDto } from "./dto/confirm-password-reset.dto";
import { RegisterDto } from "./dto/register.dto";
import { RequestPasswordResetDto } from "./dto/request-password-reset.dto";
import { VerifyEmailDto } from "./dto/verify-email.dto";
import { DEFAULT_JWT_SECRET } from "./auth.constants";
import { verifyJwt } from "./utils/jwt.util";

type AuthRequest = {
  headers: {
    cookie?: string;
  };
};

type AuthResponse = {
  cookie?: (
    name: string,
    value: string,
    options: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: "lax" | "none";
      path: string;
      maxAge?: number;
    },
  ) => void;
  clearCookie?: (
    name: string,
    options: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: "lax" | "none";
      path: string;
    },
  ) => void;
  setHeader?: (name: string, value: string | string[]) => void;
};

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post("register")
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Public()
  @Post("login")
  async login(@Body() loginDto: LoginDto, @Res({ passthrough: true }) response: AuthResponse) {
    const authResponse = await this.authService.login(loginDto);
    setAuthCookie(response, authResponse.accessToken);

    return {
      user: authResponse.user,
    };
  }

  @Public()
  @Post("password-reset/request")
  requestPasswordReset(@Body() requestPasswordResetDto: RequestPasswordResetDto) {
    return this.authService.requestPasswordReset(requestPasswordResetDto);
  }

  @Public()
  @Post("password-reset/confirm")
  confirmPasswordReset(@Body() confirmPasswordResetDto: ConfirmPasswordResetDto) {
    return this.authService.confirmPasswordReset(confirmPasswordResetDto);
  }

  @Public()
  @Post("email/verify")
  verifyEmail(@Body() verifyEmailDto: VerifyEmailDto) {
    return this.authService.verifyEmail(verifyEmailDto);
  }

  @Post("email/resend-verification")
  resendEmailVerification(@Req() request: AuthRequest) {
    const payload = this.getCookiePayload(request);

    return this.authService.resendEmailVerification(payload.sub);
  }

  @Public()
  @Get("session")
  async session(@Req() request: AuthRequest) {
    const payload = this.getCookiePayload(request);

    return this.authService.getSession(payload.sessionId, payload.sub);
  }

  @Public()
  @Post("refresh")
  async refresh(@Req() request: AuthRequest, @Res({ passthrough: true }) response: AuthResponse) {
    const payload = this.getCookiePayload(request);
    const session = await this.authService.refreshSession(payload.sessionId, payload.sub);
    setAuthCookie(response, session.accessToken);

    return {
      user: session.user,
    };
  }

  @Public()
  @Post("logout")
  async logout(@Req() request: AuthRequest, @Res({ passthrough: true }) response: AuthResponse) {
    const token = getAuthCookie(request.headers);

    if (token) {
      try {
        const payload = verifyJwt(token, process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET);
        await this.authService.revokeSession(payload.sessionId);
      } catch {
        // Clear the browser cookie even when the session token is already invalid.
      }
    }

    clearAuthCookie(response);

    return {
      ok: true,
    };
  }

  @Get("sessions")
  listSessions(@Req() request: AuthRequest) {
    const payload = this.getCookiePayload(request);

    return this.authService.listActiveSessions(payload.sub);
  }

  @Post("sessions/revoke-others")
  revokeOtherSessions(@Req() request: AuthRequest) {
    const payload = this.getCookiePayload(request);

    return this.authService.revokeOtherSessions(payload.sub, payload.sessionId);
  }

  private getCookiePayload(request: AuthRequest) {
    const token = getAuthCookie(request.headers);

    if (!token) {
      throw new UnauthorizedException("Authentication session cookie is required");
    }

    try {
      return verifyJwt(token, process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET);
    } catch {
      throw new UnauthorizedException("Invalid or expired authentication session");
    }
  }
}
