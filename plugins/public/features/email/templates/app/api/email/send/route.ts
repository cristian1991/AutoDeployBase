/**
 * Email Send API Route
 *
 * POST /api/email/send
 *
 * Send emails via the configured provider.
 */

import { NextRequest, NextResponse } from 'next/server';
import { sendEmail, verifyEmailConfig } from '@/lib/email/client';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { to, subject, template, html, text, data, attachments } = body;

    // Validate required fields
    if (!to) {
      return NextResponse.json({ error: 'Recipient (to) is required' }, { status: 400 });
    }

    if (!subject && !template) {
      return NextResponse.json(
        { error: 'Subject is required when not using a template' },
        { status: 400 }
      );
    }

    if (!template && !html && !text) {
      return NextResponse.json(
        { error: 'Either template, html, or text content is required' },
        { status: 400 }
      );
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
      return NextResponse.json({
        success: true,
        messageId: result.messageId,
        provider: result.provider
      });
    } else {
      return NextResponse.json({ error: result.error, provider: result.provider }, { status: 500 });
    }
  } catch (error) {
    console.error('Email send error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to send email' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/email/send
 *
 * Verify email configuration
 */
export async function GET() {
  try {
    const result = await verifyEmailConfig();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { valid: false, error: error instanceof Error ? error.message : 'Verification failed' },
      { status: 500 }
    );
  }
}
