/**
 * SendGrid Provider (Premium)
 *
 * Twilio SendGrid email delivery.
 * Configure via SENDGRID_API_KEY
 *
 * One-click setup: Set EMAIL_PROVIDER=sendgrid and add your API key
 */

import type { EmailProvider, SendOptions } from './index';

export class SendGridProvider implements EmailProvider {
  name = 'sendgrid';
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.SENDGRID_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('SENDGRID_API_KEY is required for SendGrid provider');
    }
  }

  async send(options: SendOptions): Promise<{ messageId?: string }> {
    // Dynamic import to avoid requiring the package if not used
    const sgMail = await import('@sendgrid/mail');
    sgMail.default.setApiKey(this.apiKey);

    const msg: any = {
      from: options.from,
      to: options.to,
      cc: options.cc,
      bcc: options.bcc,
      replyTo: options.replyTo,
      subject: options.subject,
      html: options.html,
      text: options.text
    };

    if (options.attachments?.length) {
      msg.attachments = options.attachments.map(att => ({
        filename: att.filename,
        content: att.content instanceof Buffer ? att.content.toString('base64') : att.content,
        type: att.contentType,
        disposition: 'attachment'
      }));
    }

    const [response] = await sgMail.default.send(msg);
    return { messageId: response.headers['x-message-id'] };
  }

  async verify(): Promise<boolean> {
    return !!this.apiKey;
  }
}

export default SendGridProvider;
