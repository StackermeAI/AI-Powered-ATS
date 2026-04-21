import type { EmailJobData } from "./email.templates";
import { renderEmailTemplate } from "./email.templates";
import { createEmailProvider } from "./email.providers";

export class EmailDeliveryService {
  private readonly provider = createEmailProvider();

  async sendTemplate(data: EmailJobData) {
    const renderedEmail = renderEmailTemplate(data);
    const delivery = await this.provider.deliver({
      html: renderedEmail.html,
      subject: renderedEmail.subject,
      text: renderedEmail.text,
      to: data.to,
    });

    return {
      deliveryMode: delivery.mode,
      messageId: delivery.messageId,
      subject: renderedEmail.subject,
      template: data.template,
    };
  }
}
