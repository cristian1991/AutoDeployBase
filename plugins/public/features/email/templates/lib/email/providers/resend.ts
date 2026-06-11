/**
 * Resend Provider (Premium)
 *
 * Modern email API for developers.
 * Configure via RESEND_API_KEY
 *
 * One-click setup: Set EMAIL_PROVIDER=resend and add your API key
 */

import type { EmailProvider, SendOptions } from './index';

export class ResendProvider implements EmailProvider {
  name = 'resend';
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.RESEND_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('RESEND_API_KEY is required for Resend provider');
    }
  }

  async send(options: SendOptions): Promise<{ messageId?: string }> {
    // Dynamic import to avoid requiring the package if not used
    const { Resend } = await import('resend');
    const resend = new Resend(this.apiKey);

    const { data, error } = await resend.emails.send({
      from: options.from,
      to: Array.isArray(options.to) ? options.to : [options.to],
      cc: options.cc ? (Array.isArray(options.cc) ? options.cc : [options.cc]) : undefined,
      bcc: options.bcc ? (Array.isArray(options.bcc) ? options.bcc : [options.bcc]) : undefined,
      reply_to: options.replyTo,
      subject: options.subject,
      html: options.html,
      text: options.text,
      attachments: options.attachments?.map(att => ({
        filename: att.filename,
        content: att.content as Buffer
      }))
    });

    if (error) {
      throw new Error(error.message);
    }

    return { messageId: data?.id };
  }

  async verify(): Promise<boolean> {
    // Resend doesn't have a verify endpoint, so we just check if API key is set
    return !!this.apiKey;
  }
}

export default ResendProvider;
