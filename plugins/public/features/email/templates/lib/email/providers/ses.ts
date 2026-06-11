/**
 * Amazon SES Provider (Premium)
 *
 * AWS Simple Email Service.
 * Configure via AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION
 *
 * One-click setup: Set EMAIL_PROVIDER=ses and add your AWS credentials
 */

import type { EmailProvider, SendOptions } from './index';

export class SesProvider implements EmailProvider {
  name = 'ses';

  constructor() {
    if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
      throw new Error('AWS credentials are required for SES provider');
    }
  }

  async send(options: SendOptions): Promise<{ messageId?: string }> {
    // Dynamic import to avoid requiring the package if not used
    const { SESClient, SendRawEmailCommand } = await import('@aws-sdk/client-ses');
    const nodemailer = await import('nodemailer');

    const sesClient = new SESClient({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!
      }
    });

    // Create raw email using nodemailer
    const transporter = nodemailer.createTransport({
      SES: { ses: sesClient, aws: { SendRawEmailCommand } }
    });

    const result = await transporter.sendMail({
      from: options.from,
      to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
      cc: options.cc ? (Array.isArray(options.cc) ? options.cc.join(', ') : options.cc) : undefined,
      bcc: options.bcc
        ? Array.isArray(options.bcc)
          ? options.bcc.join(', ')
          : options.bcc
        : undefined,
      replyTo: options.replyTo,
      subject: options.subject,
      html: options.html,
      text: options.text,
      attachments: options.attachments?.map(att => ({
        filename: att.filename,
        content: att.content,
        path: att.path,
        contentType: att.contentType
      }))
    });

    return { messageId: result.messageId };
  }

  async verify(): Promise<boolean> {
    try {
      const { SESClient, GetAccountCommand } = await import('@aws-sdk/client-ses');
      const sesClient = new SESClient({
        region: process.env.AWS_REGION || 'us-east-1',
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!
        }
      });
      await sesClient.send(new GetAccountCommand({}));
      return true;
    } catch {
      return false;
    }
  }
}

export default SesProvider;
