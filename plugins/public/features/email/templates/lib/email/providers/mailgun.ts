/**
 * Mailgun Provider (Premium)
 *
 * Powerful email API by Sinch.
 * Configure via MAILGUN_API_KEY and MAILGUN_DOMAIN
 *
 * One-click setup: Set EMAIL_PROVIDER=mailgun and add your credentials
 */

import type { EmailProvider, SendOptions } from './index';

export class MailgunProvider implements EmailProvider {
  name = 'mailgun';
  private apiKey: string;
  private domain: string;

  constructor() {
    this.apiKey = process.env.MAILGUN_API_KEY || '';
    this.domain = process.env.MAILGUN_DOMAIN || '';
    if (!this.apiKey || !this.domain) {
      throw new Error('MAILGUN_API_KEY and MAILGUN_DOMAIN are required for Mailgun provider');
    }
  }

  async send(options: SendOptions): Promise<{ messageId?: string }> {
    // Dynamic import to avoid requiring the package if not used
    const Mailgun = await import('mailgun.js');
    const formData = await import('form-data');

    const mailgun = new Mailgun.default(formData.default);
    const mg = mailgun.client({
      username: 'api',
      key: this.apiKey
    });

    const messageData: any = {
      from: options.from,
      to: Array.isArray(options.to) ? options.to : [options.to],
      cc: options.cc,
      bcc: options.bcc,
      'h:Reply-To': options.replyTo,
      subject: options.subject,
      html: options.html,
      text: options.text
    };

    if (options.attachments?.length) {
      messageData.attachment = options.attachments.map(att => ({
        filename: att.filename,
        data: att.content
      }));
    }

    const result = await mg.messages.create(this.domain, messageData);
    return { messageId: result.id };
  }

  async verify(): Promise<boolean> {
    return !!this.apiKey && !!this.domain;
  }
}

export default MailgunProvider;
