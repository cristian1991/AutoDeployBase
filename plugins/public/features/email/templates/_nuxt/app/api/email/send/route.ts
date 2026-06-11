import { defineEventHandler, readBody } from 'h3';
import { sendEmail, verifyEmailConfig } from '~/plugins/feature-email/lib/email/client';

export default defineEventHandler(async (event: any) => {
  try {
    if (event.node.req.method === 'GET') {
      const result = await verifyEmailConfig();
      return result;
    }

    if (event.node.req.method !== 'POST') {
      event.node.res.statusCode = 405;
      return { error: 'Method not allowed' };
    }

    const body = await readBody(event);
    const { to, subject, template, html, text, data, attachments } = body || {};

    if (!to) {
      event.node.res.statusCode = 400;
      return { error: 'Recipient (to) is required' };
    }

    if (!subject && !template) {
      event.node.res.statusCode = 400;
      return { error: 'Subject is required when not using a template' };
    }

    if (!template && !html && !text) {
      event.node.res.statusCode = 400;
      return { error: 'Either template, html, or text content is required' };
    }

    const result = await sendEmail({
      to,
      subject,
      template,
      html,
      text,
      data,
      attachments
    });

    if (result.success) {
      return {
        success: true,
        messageId: result.messageId,
        provider: result.provider
      };
    }

    event.node.res.statusCode = 500;
    return { error: result.error, provider: result.provider };
  } catch (error) {
    console.error('Email send error:', error);
    event.node.res.statusCode = 500;
    return { error: error instanceof Error ? error.message : 'Failed to send email' };
  }
});
