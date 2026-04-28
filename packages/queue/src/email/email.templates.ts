import type { BackgroundJobData } from "../jobs/job-metadata";

type DailyDigestEmailPayload = {
  generatedFor: string;
  organizationName?: string;
  dashboardUrl?: string;
  metrics?: {
    activeApplications: number;
    candidates: number;
    openJobs: number;
    pendingReviews: number;
  };
};

type OrganizationMemberInviteEmailPayload = {
  acceptUrl?: string;
  invitedByName: string | null;
  loginUrl: string;
  organizationName: string;
  recipientName: string | null;
  role: string;
  temporaryPassword: string | null;
};

type PublicApplicationConfirmationEmailPayload = {
  applicationId: string;
  candidateName: string;
  jobTitle: string;
};

type RecruiterApplicationNotificationPayload = {
  applicationId: string;
  applicationUrl: string;
  candidateEmail: string;
  candidateName: string;
  jobTitle: string;
  source: string | null;
};

type ApplicationStageUpdatedEmailPayload = {
  candidateName: string;
  currentStatus: string;
  jobTitle: string;
  previousStatus: string;
};

type InterviewReminderEmailPayload = {
  candidateName: string;
  interviewId: string;
  jobTitle: string;
  scheduledAt: string;
};

type PasswordResetEmailPayload = {
  resetUrl: string;
  recipientName: string | null;
};

type EmailVerificationPayload = {
  verificationUrl: string;
  recipientName: string | null;
};

type BillingNoticePayload = {
  billingUrl: string;
  organizationName: string;
  plan: string;
  status: string;
  currentPeriodEnd: string | null;
};

type EmailJobBase = BackgroundJobData & {
  subject?: string;
  to: string;
};

export type EmailJobData =
  | {
      payload: DailyDigestEmailPayload;
      template: "daily-digest";
    } & EmailJobBase
  | {
      payload: OrganizationMemberInviteEmailPayload;
      template: "organization-member-invite";
    } & EmailJobBase
  | {
      payload: PublicApplicationConfirmationEmailPayload;
      template: "public-application-confirmation";
    } & EmailJobBase
  | {
      payload: RecruiterApplicationNotificationPayload;
      template: "recruiter-application-notification";
    } & EmailJobBase
  | {
      payload: ApplicationStageUpdatedEmailPayload;
      template: "application-stage-updated";
    } & EmailJobBase
  | {
      payload: InterviewReminderEmailPayload;
      template: "interview-reminder";
    } & EmailJobBase
  | {
      payload: PasswordResetEmailPayload;
      template: "password-reset";
    } & EmailJobBase
  | {
      payload: EmailVerificationPayload;
      template: "email-verification";
    } & EmailJobBase
  | {
      payload: BillingNoticePayload;
      template: "billing-notice";
    } & EmailJobBase;

export type RenderedEmailTemplate = {
  html: string;
  subject: string;
  text: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatStatusLabel(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function renderDailyDigestEmail(data: Extract<EmailJobData, { template: "daily-digest" }>): RenderedEmailTemplate {
  const subject = data.subject ?? "Daily recruiter digest";
  const text = [
    "Daily recruiter digest",
    "",
    `Generated for: ${data.payload.generatedFor}`,
    `Generated at: ${new Date().toISOString()}`,
    data.payload.organizationName ? `Organization: ${data.payload.organizationName}` : null,
    data.payload.metrics
      ? [
          "",
          `Open jobs: ${data.payload.metrics.openJobs}`,
          `Active applications: ${data.payload.metrics.activeApplications}`,
          `Candidates: ${data.payload.metrics.candidates}`,
          `Pending reviews: ${data.payload.metrics.pendingReviews}`,
        ].join("\n")
      : null,
    data.payload.dashboardUrl ? `Dashboard: ${data.payload.dashboardUrl}` : null,
    "",
    "Queue-based digest delivery is active.",
  ].filter((line): line is string => line !== null).join("\n");

  const html = [
    "<h1>Daily recruiter digest</h1>",
    `<p><strong>Generated for:</strong> ${escapeHtml(data.payload.generatedFor)}</p>`,
    `<p><strong>Generated at:</strong> ${escapeHtml(new Date().toISOString())}</p>`,
    data.payload.organizationName
      ? `<p><strong>Organization:</strong> ${escapeHtml(data.payload.organizationName)}</p>`
      : "",
    data.payload.metrics
      ? [
          "<ul>",
          `<li><strong>Open jobs:</strong> ${data.payload.metrics.openJobs}</li>`,
          `<li><strong>Active applications:</strong> ${data.payload.metrics.activeApplications}</li>`,
          `<li><strong>Candidates:</strong> ${data.payload.metrics.candidates}</li>`,
          `<li><strong>Pending reviews:</strong> ${data.payload.metrics.pendingReviews}</li>`,
          "</ul>",
        ].join("")
      : "",
    data.payload.dashboardUrl
      ? `<p><a href="${escapeHtml(data.payload.dashboardUrl)}">Open dashboard</a></p>`
      : "",
    "<p>Queue-based digest delivery is active.</p>",
  ].join("");

  return { html, subject, text };
}

function renderRecruiterApplicationNotificationEmail(
  data: Extract<EmailJobData, { template: "recruiter-application-notification" }>,
): RenderedEmailTemplate {
  const subject = data.subject ?? `New application for ${data.payload.jobTitle}`;
  const source = data.payload.source ?? "Career site";
  const text = [
    `New application for ${data.payload.jobTitle}`,
    "",
    `Candidate: ${data.payload.candidateName}`,
    `Email: ${data.payload.candidateEmail}`,
    `Source: ${source}`,
    `Application: ${data.payload.applicationUrl}`,
  ].join("\n");
  const html = [
    `<h1>New application for ${escapeHtml(data.payload.jobTitle)}</h1>`,
    `<p><strong>Candidate:</strong> ${escapeHtml(data.payload.candidateName)}</p>`,
    `<p><strong>Email:</strong> ${escapeHtml(data.payload.candidateEmail)}</p>`,
    `<p><strong>Source:</strong> ${escapeHtml(source)}</p>`,
    `<p><a href="${escapeHtml(data.payload.applicationUrl)}">Review application</a></p>`,
  ].join("");

  return { html, subject, text };
}

function renderOrganizationMemberInviteEmail(
  data: Extract<EmailJobData, { template: "organization-member-invite" }>,
): RenderedEmailTemplate {
  const recipientName = data.payload.recipientName ?? "there";
  const inviter = data.payload.invitedByName ?? "Your team";
  const subject = data.subject ?? `You've been invited to ${data.payload.organizationName}`;
  const text = [
    `Hi ${recipientName},`,
    "",
    `${inviter} added you to ${data.payload.organizationName} as a ${data.payload.role}.`,
    data.payload.acceptUrl
      ? `Accept invitation: ${data.payload.acceptUrl}`
      : `Sign in here: ${data.payload.loginUrl}`,
    data.payload.temporaryPassword
      ? `Temporary password: ${data.payload.temporaryPassword}`
      : data.payload.acceptUrl
        ? "Create your password when accepting the invitation."
        : "Use your existing password to sign in.",
    "",
    "You can change your password after you sign in.",
  ].join("\n");

  const html = [
    `<p>Hi ${escapeHtml(recipientName)},</p>`,
    `<p>${escapeHtml(inviter)} added you to <strong>${escapeHtml(data.payload.organizationName)}</strong> as a <strong>${escapeHtml(data.payload.role)}</strong>.</p>`,
    data.payload.acceptUrl
      ? `<p><a href="${escapeHtml(data.payload.acceptUrl)}">Accept invitation</a></p>`
      : `<p><a href="${escapeHtml(data.payload.loginUrl)}">Sign in to your account</a></p>`,
    data.payload.temporaryPassword
      ? `<p><strong>Temporary password:</strong> <code>${escapeHtml(data.payload.temporaryPassword)}</code></p>`
      : data.payload.acceptUrl
        ? "<p>Create your password when accepting the invitation.</p>"
        : "<p>Use your existing password to sign in.</p>",
    "<p>You can change your password after you sign in.</p>",
  ].join("");

  return { html, subject, text };
}

function renderPublicApplicationConfirmationEmail(
  data: Extract<EmailJobData, { template: "public-application-confirmation" }>,
): RenderedEmailTemplate {
  const subject = data.subject ?? `Application received for ${data.payload.jobTitle}`;
  const text = [
    `Hi ${data.payload.candidateName},`,
    "",
    `We received your application for ${data.payload.jobTitle}.`,
    `Application ID: ${data.payload.applicationId}`,
    "",
    "Our recruiting team will review your application and follow up if there's a fit.",
  ].join("\n");

  const html = [
    `<p>Hi ${escapeHtml(data.payload.candidateName)},</p>`,
    `<p>We received your application for <strong>${escapeHtml(data.payload.jobTitle)}</strong>.</p>`,
    `<p><strong>Application ID:</strong> ${escapeHtml(data.payload.applicationId)}</p>`,
    "<p>Our recruiting team will review your application and follow up if there's a fit.</p>",
  ].join("");

  return { html, subject, text };
}

function renderApplicationStageUpdatedEmail(
  data: Extract<EmailJobData, { template: "application-stage-updated" }>,
): RenderedEmailTemplate {
  const currentStatus = formatStatusLabel(data.payload.currentStatus);
  const previousStatus = formatStatusLabel(data.payload.previousStatus);
  const subject = data.subject ?? `Application update for ${data.payload.jobTitle}`;
  const text = [
    `Hi ${data.payload.candidateName},`,
    "",
    `Your application for ${data.payload.jobTitle} moved from ${previousStatus} to ${currentStatus}.`,
    "",
    "We'll be in touch if any next steps are needed from you.",
  ].join("\n");

  const html = [
    `<p>Hi ${escapeHtml(data.payload.candidateName)},</p>`,
    `<p>Your application for <strong>${escapeHtml(data.payload.jobTitle)}</strong> moved from <strong>${escapeHtml(previousStatus)}</strong> to <strong>${escapeHtml(currentStatus)}</strong>.</p>`,
    "<p>We'll be in touch if any next steps are needed from you.</p>",
  ].join("");

  return { html, subject, text };
}

function renderInterviewReminderEmail(
  data: Extract<EmailJobData, { template: "interview-reminder" }>,
): RenderedEmailTemplate {
  const subject = data.subject ?? `Interview reminder for ${data.payload.jobTitle}`;
  const text = [
    `Hi ${data.payload.candidateName},`,
    "",
    `This is a reminder about your upcoming interview for ${data.payload.jobTitle}.`,
    `Interview time: ${data.payload.scheduledAt}`,
    `Interview ID: ${data.payload.interviewId}`,
    "",
    "Please reach out to the recruiting team if you need to reschedule.",
  ].join("\n");

  const html = [
    `<p>Hi ${escapeHtml(data.payload.candidateName)},</p>`,
    `<p>This is a reminder about your upcoming interview for <strong>${escapeHtml(data.payload.jobTitle)}</strong>.</p>`,
    `<p><strong>Interview time:</strong> ${escapeHtml(data.payload.scheduledAt)}</p>`,
    `<p><strong>Interview ID:</strong> ${escapeHtml(data.payload.interviewId)}</p>`,
    "<p>Please reach out to the recruiting team if you need to reschedule.</p>",
  ].join("");

  return { html, subject, text };
}

function renderPasswordResetEmail(
  data: Extract<EmailJobData, { template: "password-reset" }>,
): RenderedEmailTemplate {
  const recipientName = data.payload.recipientName ?? "there";
  const subject = data.subject ?? "Reset your AI Powered ATS password";
  const text = [
    `Hi ${recipientName},`,
    "",
    "Use the link below to reset your password. This link expires soon and can only be used once.",
    data.payload.resetUrl,
    "",
    "If you did not request this, you can ignore this email.",
  ].join("\n");
  const html = [
    `<p>Hi ${escapeHtml(recipientName)},</p>`,
    "<p>Use the link below to reset your password. This link expires soon and can only be used once.</p>",
    `<p><a href="${escapeHtml(data.payload.resetUrl)}">Reset password</a></p>`,
    "<p>If you did not request this, you can ignore this email.</p>",
  ].join("");

  return { html, subject, text };
}

function renderEmailVerificationEmail(
  data: Extract<EmailJobData, { template: "email-verification" }>,
): RenderedEmailTemplate {
  const recipientName = data.payload.recipientName ?? "there";
  const subject = data.subject ?? "Verify your AI Powered ATS email";
  const text = [
    `Hi ${recipientName},`,
    "",
    "Verify your email address to finish securing your account.",
    data.payload.verificationUrl,
  ].join("\n");
  const html = [
    `<p>Hi ${escapeHtml(recipientName)},</p>`,
    "<p>Verify your email address to finish securing your account.</p>",
    `<p><a href="${escapeHtml(data.payload.verificationUrl)}">Verify email</a></p>`,
  ].join("");

  return { html, subject, text };
}

function renderBillingNoticeEmail(
  data: Extract<EmailJobData, { template: "billing-notice" }>,
): RenderedEmailTemplate {
  const subject = data.subject ?? `Billing status changed: ${formatStatusLabel(data.payload.status)}`;
  const periodEnd = data.payload.currentPeriodEnd ?? "Not set";
  const text = [
    `Billing update for ${data.payload.organizationName}`,
    "",
    `Plan: ${data.payload.plan}`,
    `Status: ${data.payload.status}`,
    `Current period ends: ${periodEnd}`,
    `Billing: ${data.payload.billingUrl}`,
  ].join("\n");
  const html = [
    `<h1>Billing update for ${escapeHtml(data.payload.organizationName)}</h1>`,
    `<p><strong>Plan:</strong> ${escapeHtml(data.payload.plan)}</p>`,
    `<p><strong>Status:</strong> ${escapeHtml(data.payload.status)}</p>`,
    `<p><strong>Current period ends:</strong> ${escapeHtml(periodEnd)}</p>`,
    `<p><a href="${escapeHtml(data.payload.billingUrl)}">Open billing</a></p>`,
  ].join("");

  return { html, subject, text };
}

export function renderEmailTemplate(data: EmailJobData): RenderedEmailTemplate {
  switch (data.template) {
    case "daily-digest":
      return renderDailyDigestEmail(data);
    case "organization-member-invite":
      return renderOrganizationMemberInviteEmail(data);
    case "public-application-confirmation":
      return renderPublicApplicationConfirmationEmail(data);
    case "recruiter-application-notification":
      return renderRecruiterApplicationNotificationEmail(data);
    case "application-stage-updated":
      return renderApplicationStageUpdatedEmail(data);
    case "interview-reminder":
      return renderInterviewReminderEmail(data);
    case "password-reset":
      return renderPasswordResetEmail(data);
    case "email-verification":
      return renderEmailVerificationEmail(data);
    case "billing-notice":
      return renderBillingNoticeEmail(data);
    default:
      throw new Error(`Unsupported email template: ${(data as { template: string }).template}`);
  }
}
