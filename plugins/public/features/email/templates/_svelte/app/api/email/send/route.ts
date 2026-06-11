// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { sendEmail, verifyEmailConfig } from '../../../../../lib/email/client';

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const { to, subject, template, html, text, data, attachments } = body || {};

    if (!to) {
      return json({ error: 'Recipient (to) is required' }, { status: 400 });
    }
    if (!subject && !template) {
      return json({ error: 'Subject is required when not using a template' }, { status: 400 });
    }
    if (!template && !html && !text) {
      return json({ error: 'Either template, html, or text content is required' }, { status: 400 });
    }

    const result = await sendEmail({ to, subject, template, html, text, data, attachments });
    if (result.success) {
      return json({ success: true, messageId: result.messageId, provider: result.provider });
    }
    return json({ error: result.error, provider: result.provider }, { status: 500 });
  } catch (error) {
    console.error('Email send error:', error);
    return json({ error: error instanceof Error ? error.message : 'Failed to send email' }, { status: 500 });
  }
};

export const GET: RequestHandler = async () => {
  try {
    return json(await verifyEmailConfig());
  } catch (error) {
    return json({ valid: false, error: error instanceof Error ? error.message : 'Verification failed' }, { status: 500 });
  }
};
