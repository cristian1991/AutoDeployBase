/**
 * Postmark Provider (Premium)
 *
 * Transactional email with deliverability focus.
 * Configure via POSTMARK_API_KEY
 *
 * One-click setup: Set EMAIL_PROVIDER=postmark and add your API key
 */

import type { EmailProvider, SendOptions } from './index';

export class PostmarkProvider implements EmailProvider {
  name = 'postmark';
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.POSTMARK_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('POSTMARK_API_KEY is required for Postmark provider');
    }
  }

  async send(options: SendOptions): Promise<{ messageId?: string }> {
    // Dynamic import to avoid requiring the package if not used
    const postmark = await import('postmark');
    const client = new postmark.ServerClient(this.apiKey);

    const message: any = {
      From: options.from,
      To: Array.isArray(options.to) ? options.to.join(', ') : options.to,
      Cc: options.cc ? (Array.isArray(options.cc) ? options.cc.join(', ') : options.cc) : undefined,
      Bcc: options.bcc
        ? Array.isArray(options.bcc)
          ? options.bcc.join(', ')
          : options.bcc
        : undefined,
      ReplyTo: options.replyTo,
      Subject: options.subject,
      HtmlBody: options.html,
      TextBody: options.text
    };

    if (options.attachments?.length) {
      message.Attachments = options.attachments.map(att => ({
        Name: att.filename,
        Content: att.content instanceof Buffer ? att.content.toString('base64') : att.content,
        ContentType: att.contentType || 'application/octet-stream'
      }));
    }

    const result = await client.sendEmail(message);
    return { messageId: result.MessageID };
  }

  async verify(): Promise<boolean> {
    try {
      const postmark = await import('postmark');
      const client = new postmark.ServerClient(this.apiKey);
      await client.getServer();
      return true;
    } catch {
      return false;
    }
  }
}

export default PostmarkProvider;
