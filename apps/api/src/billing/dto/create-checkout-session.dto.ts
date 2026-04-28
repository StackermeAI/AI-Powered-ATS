import type { BillingPlan } from "../billing.constants";

export class CreateCheckoutSessionDto {
  plan?: BillingPlan;
}
