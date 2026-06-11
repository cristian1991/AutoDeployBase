/**
 * Email Sender
 *
 * Template-based email sending with attachment support.
 * Uses Nodemailer for delivery, supports multiple providers.
 */

import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';

// Template cache
const templateCache = new Map();

// Transporter instance (lazy initialized)
let transporter = null;

/**
 * Initialize email transporter
 * @param {Object} config - SMTP configuration
 */
export function initializeEmailTransporter(config = {}) {
  transporter = nodemailer.createTransport({
    host: config.host || process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(config.port || process.env.SMTP_PORT || '587'),
    secure: config.secure ?? (process.env.SMTP_SECURE === 'true'),
    auth: {
      user: config.user || process.env.SMTP_USER,
      pass: config.pass || process.env.SMTP_PASS
    }
  });
}

/**
 * Get or create transporter
 */
function getTransporter() {
  if (!transporter) {
    initializeEmailTransporter();
  }
  return transporter;
}

/**
 * Send email with optional template
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email(s)
 * @param {string} options.subject - Email subject
 * @param {string} options.template - Template name (optional)
 * @param {string} options.html - Raw HTML content (if no template)
 * @param {string} options.text - Plain text content
 * @param {Object} options.data - Data for template variables
 * @param {Object[]} options.attachments - File attachments
 * @returns {Promise<Object>} Send result
 */
export async function sendEmail(options) {
  const {
    to,
    subject,
    template,
    html,
    text,
    data = {},
    attachments = []
  } = options;

  // Render template if provided
  let emailHtml = html;
  let emailText = text;

  if (template) {
    const templateDef = await loadEmailTemplate(template);
    if (templateDef) {
      emailHtml = renderEmailTemplate(templateDef.html, data);
      emailText = templateDef.text ? renderEmailTemplate(templateDef.text, data) : undefined;
    }
  }

  // Format attachments
  const formattedAttachments = attachments.map(att => {
    if (att.buffer || att.content) {
      return {
        filename: att.filename,
        content: att.buffer || att.content
      };
    }
    if (att.path) {
      return {
        filename: att.filename || path.basename(att.path),
        path: att.path
      };
    }
    return att;
  });

  const mailOptions = {
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: renderEmailTemplate(subject || '', data),
    html: emailHtml,
    text: emailText,
    attachments: formattedAttachments
  };

  const transport = getTransporter();
  const info = await transport.sendMail(mailOptions);

  return {
    success: true,
    messageId: info.messageId,
    accepted: info.accepted,
    rejected: info.rejected
  };
}

/**
 * Load email template
 * @param {string} templateName - Template name
 * @returns {Promise<Object>} Template definition
 */
async function loadEmailTemplate(templateName) {
  // Check cache
  if (templateCache.has(templateName)) {
    return templateCache.get(templateName);
  }

  // Try loading from file
  const templatePath = path.join(process.cwd(), 'templates', 'email', `${templateName}.json`);
  if (fs.existsSync(templatePath)) {
    const template = JSON.parse(fs.readFileSync(templatePath, 'utf-8'));
    templateCache.set(templateName, template);
    return template;
  }

  // Try HTML file
  const htmlPath = path.join(process.cwd(), 'templates', 'email', `${templateName}.html`);
  if (fs.existsSync(htmlPath)) {
    const template = {
      html: fs.readFileSync(htmlPath, 'utf-8')
    };
    templateCache.set(templateName, template);
    return template;
  }

  // Built-in templates
  const builtIn = getBuiltInTemplate(templateName);
  if (builtIn) {
    templateCache.set(templateName, builtIn);
    return builtIn;
  }

  return null;
}

/**
 * Get built-in email template
 * @param {string} name - Template name
 * @returns {Object|null}
 */
function getBuiltInTemplate(name) {
  const templates = {
    'pdf-attachment': {
      html: `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #2563eb; color: white; padding: 20px; text-align: center; }
    .content { padding: 20px; background: #f9fafb; }
    .footer { padding: 15px; text-align: center; font-size: 12px; color: #6b7280; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>{{appName}}</h1>
    </div>
    <div class="content">
      <p>Hello {{user.name}},</p>
      <p>Please find the attached document.</p>
      <p>If you have any questions, please don't hesitate to contact us.</p>
    </div>
    <div class="footer">
      <p>This email was sent automatically. Please do not reply directly.</p>
    </div>
  </div>
</body>
</html>
      `,
      text: 'Hello {{user.name}},\n\nPlease find the attached document.\n\nIf you have any questions, please don\'t hesitate to contact us.'
    },

    'welcome': {
      html: `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #2563eb; color: white; padding: 30px; text-align: center; }
    .content { padding: 30px; background: #ffffff; }
    .button { display: inline-block; background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; }
    .footer { padding: 20px; text-align: center; font-size: 12px; color: #6b7280; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Welcome to {{appName}}!</h1>
    </div>
    <div class="content">
      <p>Hi {{user.name}},</p>
      <p>Thank you for signing up! We're excited to have you on board.</p>
      <p>To get started, click the button below:</p>
      <p style="text-align: center; margin: 30px 0;">
        <a href="{{dashboardUrl}}" class="button">Go to Dashboard</a>
      </p>
      <p>If you have any questions, feel free to reach out to our support team.</p>
    </div>
    <div class="footer">
      <p>&copy; {{year}} {{appName}}. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
      `,
      text: 'Welcome to {{appName}}!\n\nHi {{user.name}},\n\nThank you for signing up! We\'re excited to have you on board.\n\nGo to your dashboard: {{dashboardUrl}}'
    },

    'password-reset': {
      html: `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #dc2626; color: white; padding: 20px; text-align: center; }
    .content { padding: 30px; background: #ffffff; }
    .button { display: inline-block; background: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; }
    .footer { padding: 20px; text-align: center; font-size: 12px; color: #6b7280; }
    .warning { background: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 5px; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Password Reset Request</h1>
    </div>
    <div class="content">
      <p>Hi {{user.name}},</p>
      <p>We received a request to reset your password. Click the button below to create a new password:</p>
      <p style="text-align: center; margin: 30px 0;">
        <a href="{{resetUrl}}" class="button">Reset Password</a>
      </p>
      <div class="warning">
        <strong>⚠️ Important:</strong> This link will expire in {{expiresIn}}. If you didn't request this, please ignore this email.
      </div>
    </div>
    <div class="footer">
      <p>If you didn't request a password reset, you can safely ignore this email.</p>
    </div>
  </div>
</body>
</html>
      `,
      text: 'Password Reset Request\n\nHi {{user.name}},\n\nWe received a request to reset your password.\n\nReset your password: {{resetUrl}}\n\nThis link will expire in {{expiresIn}}.\n\nIf you didn\'t request this, please ignore this email.'
    },

    'notification': {
      html: `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .content { padding: 20px; background: #f9fafb; border-left: 4px solid #2563eb; }
  </style>
</head>
<body>
  <div class="container">
    <div class="content">
      <h2>{{title}}</h2>
      <p>{{message}}</p>
    </div>
  </div>
</body>
</html>
      `,
      text: '{{title}}\n\n{{message}}'
    }
  };

  return templates[name] || null;
}

/**
 * Render email template with variables
 * @param {string} template - Template string
 * @param {Object} data - Data for substitution
 * @returns {string}
 */
function renderEmailTemplate(template, data) {
  // Add default data
  const enrichedData = {
    year: new Date().getFullYear(),
    appName: process.env.APP_NAME || 'AutoDeployBase',
    ...data
  };

  return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
    const value = getNestedValue(enrichedData, path.trim());
    return value !== undefined ? String(value) : match;
  });
}

/**
 * Get nested value from object
 */
function getNestedValue(obj, path) {
  return path.split('.').reduce((current, key) => current?.[key], obj);
}

/**
 * Clear template cache
 */
export function clearEmailTemplateCache() {
  templateCache.clear();
}

/**
 * Verify SMTP connection
 * @returns {Promise<boolean>}
 */
export async function verifyConnection() {
  try {
    const transport = getTransporter();
    await transport.verify();
    return true;
  } catch (error) {
    console.error('SMTP connection failed:', error.message);
    return false;
  }
}

export default {
  sendEmail,
  initializeEmailTransporter,
  verifyConnection,
  clearEmailTemplateCache
};
