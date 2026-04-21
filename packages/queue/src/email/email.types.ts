export type EmailDeliveryMessage = {
  html: string;
  subject: string;
  text: string;
  to: string;
};

export type EmailDeliveryResult = {
  messageId: string;
  mode: "log" | "smtp";
};

export interface EmailProvider {
  deliver(message: EmailDeliveryMessage): Promise<EmailDeliveryResult>;
}
