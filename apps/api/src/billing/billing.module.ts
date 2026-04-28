import { Module } from "@nestjs/common";

import { EmailModule } from "../email/email.module";
import { BillingController } from "./billing.controller";
import { BillingService } from "./billing.service";
import { StripeBillingClient } from "./stripe-billing.client";

@Module({
  imports: [EmailModule],
  controllers: [BillingController],
  providers: [BillingService, StripeBillingClient],
  exports: [BillingService],
})
export class BillingModule {}
