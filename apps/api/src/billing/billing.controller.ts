import { Body, Controller, Get, Headers, Post, Req } from "@nestjs/common";
import { UserRole } from "@ai-powered-ats/db";

import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { BillingService } from "./billing.service";
import { CreateCheckoutSessionDto } from "./dto/create-checkout-session.dto";

type RawBodyRequest = {
  rawBody?: Buffer;
};

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("billing")
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get("plans")
  listPlans() {
    return this.billingService.listPlans();
  }

  @Get("subscription")
  getSubscription(@CurrentUser() currentUser: AuthenticatedUser) {
    return this.billingService.getBillingOverview(currentUser);
  }

  @Roles(UserRole.ADMIN)
  @Post("checkout")
  createCheckoutSession(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() createCheckoutSessionDto: CreateCheckoutSessionDto,
  ) {
    return this.billingService.createCheckoutSession(currentUser, createCheckoutSessionDto?.plan);
  }

  @Roles(UserRole.ADMIN)
  @Post("portal")
  createPortalSession(@CurrentUser() currentUser: AuthenticatedUser) {
    return this.billingService.createPortalSession(currentUser);
  }

  @Public()
  @Post("webhooks/stripe")
  handleStripeWebhook(
    @Body() body: unknown,
    @Headers("stripe-signature") signature: string | undefined,
    @Req() request: RawBodyRequest,
  ) {
    return this.billingService.handleStripeWebhook({
      body,
      rawBody: request.rawBody,
      signature,
    });
  }
}
