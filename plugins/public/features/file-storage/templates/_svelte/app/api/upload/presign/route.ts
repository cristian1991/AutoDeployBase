// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getPresignedUrl } from '../../../../../../lib/storage/client';

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const { filename, contentType } = body || {};
    if (!filename) {
      return json({ error: 'Filename is required' }, { status: 400 });
    }

    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const ext = filename.split('.').pop();
    const key = `uploads/${timestamp}-${randomSuffix}.${ext}`;

    const result = await getPresignedUrl({
      key,
      operation: 'put',
      contentType: contentType || 'application/octet-stream',
      expiresIn: 3600
    });

    return json({ uploadUrl: result.url, key, expiresAt: result.expiresAt.toISOString() });
  } catch (error) {
    console.error('Presign error:', error);
    return json({ error: error instanceof Error ? error.message : 'Failed to generate presigned URL' }, { status: 500 });
  }
};
