/**
 * Email Templates
 *
 * Built-in responsive email templates with variable substitution.
 */

export type EmailTemplate =
  | 'welcome'
  | 'password-reset'
  | 'verification'
  | 'notification'
  | 'invoice'
  | 'invitation';

interface RenderedEmail {
  subject?: string;
  html: string;
  text?: string;
}

const APP_NAME = process.env.APP_NAME || '{{PROJECT_NAME}}';
const YEAR = new Date().getFullYear();

const baseStyles = `
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 0 auto; padding: 0; }
  .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 20px; text-align: center; }
  .header h1 { margin: 0; font-size: 28px; font-weight: 600; }
  .content { padding: 40px 30px; background: #ffffff; }
  .content p { margin: 0 0 16px; }
  .button { display: inline-block; background: #667eea; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 500; margin: 20px 0; }
  .button:hover { background: #5a67d8; }
  .footer { padding: 30px; text-align: center; font-size: 13px; color: #6b7280; background: #f9fafb; }
  .warning { background: #fef3c7; border: 1px solid #f59e0b; padding: 16px; border-radius: 6px; margin: 20px 0; }
  .info { background: #dbeafe; border: 1px solid #3b82f6; padding: 16px; border-radius: 6px; margin: 20px 0; }
`;

const templates: Record<EmailTemplate, (data: Record<string, any>) => RenderedEmail> = {
  welcome: data => ({
    subject: `Welcome to ${APP_NAME}!`,
    html: `
<!DOCTYPE html>
<html>
<head><style>${baseStyles}</style></head>
<body>
  <div class="container">
    <div class="header">
      <h1>Welcome to ${APP_NAME}!</h1>
    </div>
    <div class="content">
      <p>Hi ${data.name || 'there'},</p>
      <p>Thank you for signing up! We're thrilled to have you on board.</p>
      <p>Your account is ready to go. Click the button below to get started:</p>
      <p style="text-align: center;">
        <a href="${data.dashboardUrl || '#'}" class="button">Go to Dashboard</a>
      </p>
      <p>If you have any questions, just reply to this email. We're always happy to help!</p>
    </div>
    <div class="footer">
      <p>&copy; ${YEAR} ${APP_NAME}. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
    `,
    text: `Welcome to ${APP_NAME}!\n\nHi ${data.name || 'there'},\n\nThank you for signing up! Your account is ready.\n\nGo to your dashboard: ${data.dashboardUrl || '#'}`
  }),

  'password-reset': data => ({
    subject: 'Password Reset Request',
    html: `
<!DOCTYPE html>
<html>
<head><style>${baseStyles}</style></head>
<body>
  <div class="container">
    <div class="header" style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);">
      <h1>Password Reset</h1>
    </div>
    <div class="content">
      <p>Hi ${data.name || 'there'},</p>
      <p>We received a request to reset your password. Click the button below to create a new password:</p>
      <p style="text-align: center;">
        <a href="${data.resetUrl}" class="button" style="background: #dc2626;">Reset Password</a>
      </p>
      <div class="warning">
        <strong>Important:</strong> This link will expire in ${data.expiresIn || '1 hour'}. If you didn't request this, please ignore this email.
      </div>
    </div>
    <div class="footer">
      <p>If you didn't request a password reset, you can safely ignore this email.</p>
    </div>
  </div>
</body>
</html>
    `,
    text: `Password Reset Request\n\nHi ${data.name || 'there'},\n\nReset your password: ${data.resetUrl}\n\nThis link expires in ${data.expiresIn || '1 hour'}.`
  }),

  verification: data => ({
    subject: 'Verify Your Email',
    html: `
<!DOCTYPE html>
<html>
<head><style>${baseStyles}</style></head>
<body>
  <div class="container">
    <div class="header">
      <h1>Verify Your Email</h1>
    </div>
    <div class="content">
      <p>Hi ${data.name || 'there'},</p>
      <p>Please verify your email address by clicking the button below:</p>
      <p style="text-align: center;">
        <a href="${data.verifyUrl}" class="button">Verify Email</a>
      </p>
      <div class="info">
        If you didn't create an account with ${APP_NAME}, you can safely ignore this email.
      </div>
    </div>
    <div class="footer">
      <p>&copy; ${YEAR} ${APP_NAME}. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
    `,
    text: `Verify Your Email\n\nHi ${data.name || 'there'},\n\nVerify your email: ${data.verifyUrl}`
  }),

  notification: data => ({
    subject: data.title,
    html: `
<!DOCTYPE html>
<html>
<head><style>${baseStyles}</style></head>
<body>
  <div class="container">
    <div class="content" style="border-left: 4px solid #667eea; margin: 20px;">
      <h2 style="margin-top: 0;">${data.title}</h2>
      <p>${data.message}</p>
      ${
        data.actionUrl
          ? `
      <p style="text-align: center;">
        <a href="${data.actionUrl}" class="button">${data.actionText || 'View Details'}</a>
      </p>
      `
          : ''
      }
    </div>
  </div>
</body>
</html>
    `,
    text: `${data.title}\n\n${data.message}${data.actionUrl ? `\n\n${data.actionText || 'View Details'}: ${data.actionUrl}` : ''}`
  }),

  invoice: data => ({
    subject: `Invoice #${data.invoiceNumber}`,
    html: `
<!DOCTYPE html>
<html>
<head><style>${baseStyles}</style></head>
<body>
  <div class="container">
    <div class="header" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%);">
      <h1>Invoice #${data.invoiceNumber}</h1>
    </div>
    <div class="content">
      <p>Hi ${data.name || 'there'},</p>
      <p>Please find your invoice attached to this email.</p>
      <div class="info">
        <strong>Amount Due:</strong> ${data.amount}<br>
        <strong>Invoice Number:</strong> ${data.invoiceNumber}
      </div>
      <p>If you have any questions about this invoice, please reply to this email.</p>
    </div>
    <div class="footer">
      <p>&copy; ${YEAR} ${APP_NAME}. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
    `,
    text: `Invoice #${data.invoiceNumber}\n\nHi ${data.name || 'there'},\n\nAmount Due: ${data.amount}\n\nPlease find your invoice attached.`
  }),

  invitation: data => ({
    subject: `You're invited to join ${data.teamName || APP_NAME}`,
    html: `
<!DOCTYPE html>
<html>
<head><style>${baseStyles}</style></head>
<body>
  <div class="container">
    <div class="header">
      <h1>You're Invited!</h1>
    </div>
    <div class="content">
      <p>Hi ${data.name || 'there'},</p>
      <p>${data.inviterName || 'Someone'} has invited you to join <strong>${data.teamName || APP_NAME}</strong> as a ${data.role || 'member'}.</p>
      <p style="text-align: center;">
        <a href="${data.inviteUrl}" class="button">Accept Invitation</a>
      </p>
      <div class="info">
        This invitation will expire in ${data.expiresIn || '7 days'}.
      </div>
    </div>
    <div class="footer">
      <p>If you weren't expecting this invitation, you can safely ignore this email.</p>
    </div>
  </div>
</body>
</html>
    `,
    text: `You're Invited!\n\n${data.inviterName || 'Someone'} has invited you to join ${data.teamName || APP_NAME}.\n\nAccept: ${data.inviteUrl}`
  })
};

/**
 * Render an email template with data
 */
export function renderTemplate(template: EmailTemplate, data: Record<string, any>): RenderedEmail {
  const renderer = templates[template];
  if (!renderer) {
    throw new Error(`Unknown email template: ${template}`);
  }
  return renderer(data);
}

/**
 * Get list of available templates
 */
export function getAvailableTemplates(): EmailTemplate[] {
  return Object.keys(templates) as EmailTemplate[];
}

export default { renderTemplate, getAvailableTemplates };
