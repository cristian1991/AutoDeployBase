/**
 * Email Provider Factory
 *
 * Returns the appropriate email provider based on configuration.
 * Free: SMTP (Nodemailer)
 * Premium: Resend, SendGrid, Mailgun, Amazon SES, Postmark
 */

import { SmtpProvider } from './smtp';
import { ResendProvider } from './resend';
import { SendGridProvider } from './sendgrid';
import { MailgunProvider } from './mailgun';
import { SesProvider } from './ses';
import { PostmarkProvider } from './postmark';

export interface EmailProvider {
  name: string;
  send(options: SendOptions): Promise<{ messageId?: string }>;
  verify(): Promise<boolean>;
}

export interface SendOptions {
  to: string | string[];
  from: string;
  subject: string;
  html?: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content?: Buffer | string;
    path?: string;
    contentType?: string;
  }>;
  replyTo?: string;
  cc?: string | string[];
  bcc?: string | string[];
}

let cachedProvider: EmailProvider | null = null;

/**
 * Get the configured email provider
 */
export function getProvider(): EmailProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const providerName = (process.env.EMAIL_PROVIDER || 'smtp').toLowerCase();

  switch (providerName) {
    case 'resend':
      if (!process.env.RESEND_API_KEY) {
        console.warn('RESEND_API_KEY not set, falling back to SMTP');
        cachedProvider = new SmtpProvider();
      } else {
        cachedProvider = new ResendProvider();
      }
      break;

    case 'sendgrid':
      if (!process.env.SENDGRID_API_KEY) {
        console.warn('SENDGRID_API_KEY not set, falling back to SMTP');
        cachedProvider = new SmtpProvider();
      } else {
        cachedProvider = new SendGridProvider();
      }
      break;

    case 'mailgun':
      if (!process.env.MAILGUN_API_KEY) {
        console.warn('MAILGUN_API_KEY not set, falling back to SMTP');
        cachedProvider = new SmtpProvider();
      } else {
        cachedProvider = new MailgunProvider();
      }
      break;

    case 'ses':
    case 'amazon-ses':
      if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
        console.warn('AWS credentials not set, falling back to SMTP');
        cachedProvider = new SmtpProvider();
      } else {
        cachedProvider = new SesProvider();
      }
      break;

    case 'postmark':
      if (!process.env.POSTMARK_API_KEY) {
        console.warn('POSTMARK_API_KEY not set, falling back to SMTP');
        cachedProvider = new SmtpProvider();
      } else {
        cachedProvider = new PostmarkProvider();
      }
      break;

    case 'smtp':
    default:
      cachedProvider = new SmtpProvider();
  }

  return cachedProvider;
}

/**
 * Clear the cached provider (useful for testing)
 */
export function clearProviderCache(): void {
  cachedProvider = null;
}

/**
 * Get list of available providers
 */
export function getAvailableProviders(): string[] {
  return ['smtp', 'resend', 'sendgrid', 'mailgun', 'ses', 'postmark'];
}

export {
  SmtpProvider,
  ResendProvider,
  SendGridProvider,
  MailgunProvider,
  SesProvider,
  PostmarkProvider
};
