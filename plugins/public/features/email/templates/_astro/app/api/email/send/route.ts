// @ts-nocheck
import type { APIRoute } from 'astro';
import { sendEmail, verifyEmailConfig } from '@/lib/email/client';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { to, subject, template, html, text, data, attachments } = body || {};

    if (!to) {
      return new Response(JSON.stringify({ error: 'Recipient (to) is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    if (!subject && !template) {
      return new Response(JSON.stringify({ error: 'Subject is required when not using a template' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    if (!template && !html && !text) {
      return new Response(JSON.stringify({ error: 'Either template, html, or text content is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const result = await sendEmail({ to, subject, template, html, text, data, attachments });
    if (result.success) {
      return new Response(JSON.stringify({ success: true, messageId: result.messageId, provider: result.provider }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ error: result.error, provider: result.provider }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Email send error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Failed to send email' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

export const GET: APIRoute = async () => {
  try {
    const result = await verifyEmailConfig();
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ valid: false, error: error instanceof Error ? error.message : 'Verification failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
