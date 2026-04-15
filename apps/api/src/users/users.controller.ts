import { Controller, Get } from "@nestjs/common";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { UsersService } from "./users.service";

@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get("me")
  getCurrentUser(@CurrentUser() currentUser: AuthenticatedUser) {
    return this.usersService.getProfile(currentUser.id);
  }
}
