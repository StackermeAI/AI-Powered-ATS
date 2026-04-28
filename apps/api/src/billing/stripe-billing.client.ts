import { BadRequestException, Injectable, ServiceUnavailableException } from "@nestjs/common";

type StripeCustomer = {
  id: string;
};

type StripeSession = {
  id: string;
  url: string | null;
};

@Injectable()
export class StripeBillingClient {
  private readonly apiBaseUrl = "https://api.stripe.com/v1";

  isConfigured() {
    return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  }

  async createCustomer(input: { email: string; name: string }) {
    return this.request<StripeCustomer>("customers", {
      email: input.email,
      name: input.name,
    });
  }

  async createCheckoutSession(input: {
    customerId: string;
    organizationId: string;
    plan: string;
    priceId: string;
    returnBaseUrl: string;
  }) {
    return this.request<StripeSession>("checkout/sessions", {
      customer: input.customerId,
      "line_items[0][price]": input.priceId,
      "line_items[0][quantity]": "1",
      mode: "subscription",
      "metadata[organizationId]": input.organizationId,
      "metadata[plan]": input.plan,
      "subscription_data[metadata][organizationId]": input.organizationId,
      "subscription_data[metadata][plan]": input.plan,
      success_url: `${input.returnBaseUrl}/dashboard/billing?checkout=success`,
      cancel_url: `${input.returnBaseUrl}/dashboard/billing?checkout=canceled`,
    });
  }

  async createBillingPortalSession(input: { customerId: string; returnBaseUrl: string }) {
    return this.request<StripeSession>("billing_portal/sessions", {
      customer: input.customerId,
      return_url: `${input.returnBaseUrl}/dashboard/billing`,
    });
  }

  private async request<T>(path: string, params: Record<string, string>) {
    const apiKey = process.env.STRIPE_SECRET_KEY?.trim();

    if (!apiKey) {
      throw new ServiceUnavailableException("Stripe billing is not configured");
    }

    const response = await fetch(`${this.apiBaseUrl}/${path}`, {
      body: new URLSearchParams(params),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      method: "POST",
    });

    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
      const message =
        typeof body?.error?.message === "string"
          ? body.error.message
          : `Stripe request failed with status ${response.status}`;

      throw new BadRequestException(message);
    }

    return body as T;
  }
}
