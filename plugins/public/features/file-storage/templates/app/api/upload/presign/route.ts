/**
 * Presigned URL API Route
 *
 * POST /api/upload/presign
 *
 * Generate presigned URLs for direct uploads.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getPresignedUrl } from '@/lib/storage/client';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { filename, contentType } = body;

    if (!filename) {
      return NextResponse.json({ error: 'Filename is required' }, { status: 400 });
    }

    // Generate a unique key
    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const ext = filename.split('.').pop();
    const key = `uploads/${timestamp}-${randomSuffix}.${ext}`;

    const result = await getPresignedUrl({
      key,
      operation: 'put',
      contentType: contentType || 'application/octet-stream',
      expiresIn: 3600 // 1 hour
    });

    return NextResponse.json({
      uploadUrl: result.url,
      key,
      expiresAt: result.expiresAt.toISOString()
    });
  } catch (error) {
    console.error('Presign error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate presigned URL' },
      { status: 500 }
    );
  }
}
