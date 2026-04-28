import { Module } from "@nestjs/common";

import { BillingController } from "./billing.controller";
import { BillingService } from "./billing.service";
import { StripeBillingClient } from "./stripe-billing.client";

@Module({
  controllers: [BillingController],
  providers: [BillingService, StripeBillingClient],
  exports: [BillingService],
})
export class BillingModule {}
