/**
 * Email Client
 *
 * Unified email sending interface supporting multiple providers.
 * Free: Nodemailer SMTP
 * Premium: Resend, SendGrid, Mailgun, Amazon SES, Postmark
 */

import { getProvider } from './providers';
import { renderTemplate, EmailTemplate } from './templates';

export interface EmailOptions {
  to: string | string[];
  subject: string;
  template?: EmailTemplate;
  html?: string;
  text?: string;
  data?: Record<string, any>;
  attachments?: EmailAttachment[];
  from?: string;
  replyTo?: string;
  cc?: string | string[];
  bcc?: string | string[];
}

export interface EmailAttachment {
  filename: string;
  content?: Buffer | string;
  path?: string;
  contentType?: string;
}

export interface SendResult {
  success: boolean;
  messageId?: string;
  provider: string;
  error?: string;
}

/**
 * Send an email using the configured provider
 */
export async function sendEmail(options: EmailOptions): Promise<SendResult> {
  const provider = getProvider();

  // Render template if provided
  let html = options.html;
  let text = options.text;
  let subject = options.subject;

  if (options.template) {
    const rendered = renderTemplate(options.template, options.data || {});
    html = rendered.html;
    text = rendered.text || text;
    subject = rendered.subject || subject;
  }

  try {
    const result = await provider.send({
      ...options,
      subject,
      html,
      text,
      from: options.from || process.env.SMTP_FROM || process.env.EMAIL_FROM
    });

    return {
      success: true,
      messageId: result.messageId,
      provider: provider.name
    };
  } catch (error) {
    console.error(`Email send failed via ${provider.name}:`, error);
    return {
      success: false,
      provider: provider.name,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Send a welcome email
 */
export async function sendWelcomeEmail(
  to: string,
  data: { name: string; dashboardUrl?: string }
): Promise<SendResult> {
  return sendEmail({
    to,
    subject: `Welcome to ${process.env.APP_NAME || 'our platform'}!`,
    template: 'welcome',
    data
  });
}

/**
 * Send a password reset email
 */
export async function sendPasswordResetEmail(
  to: string,
  data: { name: string; resetUrl: string; expiresIn?: string }
): Promise<SendResult> {
  return sendEmail({
    to,
    subject: 'Password Reset Request',
    template: 'password-reset',
    data: {
      ...data,
      expiresIn: data.expiresIn || '1 hour'
    }
  });
}

/**
 * Send an email verification email
 */
export async function sendVerificationEmail(
  to: string,
  data: { name: string; verifyUrl: string }
): Promise<SendResult> {
  return sendEmail({
    to,
    subject: 'Verify Your Email',
    template: 'verification',
    data
  });
}

/**
 * Send a notification email
 */
export async function sendNotificationEmail(
  to: string,
  data: { title: string; message: string; actionUrl?: string; actionText?: string }
): Promise<SendResult> {
  return sendEmail({
    to,
    subject: data.title,
    template: 'notification',
    data
  });
}

/**
 * Send an invoice email with PDF attachment
 */
export async function sendInvoiceEmail(
  to: string,
  data: { name: string; invoiceNumber: string; amount: string; pdfBuffer: Buffer }
): Promise<SendResult> {
  return sendEmail({
    to,
    subject: `Invoice #${data.invoiceNumber}`,
    template: 'invoice',
    data,
    attachments: [
      {
        filename: `invoice-${data.invoiceNumber}.pdf`,
        content: data.pdfBuffer,
        contentType: 'application/pdf'
      }
    ]
  });
}

/**
 * Verify email configuration is working
 */
export async function verifyEmailConfig(): Promise<{
  valid: boolean;
  provider: string;
  error?: string;
}> {
  const provider = getProvider();

  try {
    const isValid = await provider.verify();
    return { valid: isValid, provider: provider.name };
  } catch (error) {
    return {
      valid: false,
      provider: provider.name,
      error: error instanceof Error ? error.message : 'Verification failed'
    };
  }
}

export default {
  sendEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
  sendNotificationEmail,
  sendInvoiceEmail,
  verifyEmailConfig
};
