import { Injectable, Logger } from "@nestjs/common";
import type { UserRole } from "@ai-powered-ats/db";
import type { EmailJobData } from "@ai-powered-ats/queue";

import { BullMqProducerService } from "../queue/bullmq-producer.service";

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly bullMqProducerService: BullMqProducerService) {}

  async sendOrganizationMemberInvite(input: {
    acceptUrl?: string;
    invitedByName: string | null;
    organizationName: string;
    recipientEmail: string;
    recipientName: string | null;
    role: UserRole;
    temporaryPassword: string | null;
    loginUrl: string;
  }) {
    return this.enqueueTemplateEmail(
      {
        to: input.recipientEmail,
        subject: `You've been invited to ${input.organizationName}`,
        template: "organization-member-invite",
        payload: {
          invitedByName: input.invitedByName,
          loginUrl: input.acceptUrl ?? input.loginUrl,
          organizationName: input.organizationName,
          recipientName: input.recipientName,
          role: input.role,
          temporaryPassword: input.temporaryPassword,
        },
      },
      `organization member invite email for ${input.recipientEmail}`,
    );
  }

  async sendPublicApplicationConfirmation(input: {
    applicationId: string;
    candidateEmail: string;
    candidateName: string;
    jobTitle: string;
  }) {
    return this.enqueueTemplateEmail(
      {
        to: input.candidateEmail,
        subject: `Application received for ${input.jobTitle}`,
        template: "public-application-confirmation",
        payload: {
          applicationId: input.applicationId,
          candidateName: input.candidateName,
          jobTitle: input.jobTitle,
        },
      },
      `public application confirmation email for ${input.applicationId}`,
    );
  }

  async sendApplicationStageUpdated(input: {
    candidateEmail: string;
    candidateName: string;
    currentStatus: string;
    jobTitle: string;
    previousStatus: string;
    applicationId: string;
  }) {
    return this.enqueueTemplateEmail(
      {
        to: input.candidateEmail,
        subject: `Application update for ${input.jobTitle}`,
        template: "application-stage-updated",
        payload: {
          candidateName: input.candidateName,
          currentStatus: input.currentStatus,
          jobTitle: input.jobTitle,
          previousStatus: input.previousStatus,
        },
      },
      `application stage update email for ${input.applicationId}`,
    );
  }

  async sendPasswordReset(input: {
    recipientEmail: string;
    recipientName: string | null;
    resetUrl: string;
  }) {
    return this.enqueueTemplateEmail(
      {
        to: input.recipientEmail,
        subject: "Reset your AI Powered ATS password",
        template: "password-reset",
        payload: {
          recipientName: input.recipientName,
          resetUrl: input.resetUrl,
        },
      } as never,
      `password reset email for ${input.recipientEmail}`,
    );
  }

  async sendEmailVerification(input: {
    recipientEmail: string;
    recipientName: string | null;
    verificationUrl: string;
  }) {
    return this.enqueueTemplateEmail(
      {
        to: input.recipientEmail,
        subject: "Verify your AI Powered ATS email",
        template: "email-verification",
        payload: {
          recipientName: input.recipientName,
          verificationUrl: input.verificationUrl,
        },
      } as never,
      `email verification email for ${input.recipientEmail}`,
    );
  }

  async sendEmailJob(data: EmailJobData, contextDescription = `email ${data.template}`) {
    return this.enqueueTemplateEmail(data, contextDescription);
  }

  private async enqueueTemplateEmail(data: EmailJobData, contextDescription: string) {
    try {
      return await this.bullMqProducerService.enqueueEmail(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      this.logger.warn(`Unable to enqueue ${contextDescription}: ${message}`);
      return null;
    }
  }
}
