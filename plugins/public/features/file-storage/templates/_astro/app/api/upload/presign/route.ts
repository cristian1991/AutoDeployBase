// @ts-nocheck
import type { APIRoute } from 'astro';
import { getPresignedUrl } from '@/lib/storage/client';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { filename, contentType } = body || {};

    if (!filename) {
      return new Response(JSON.stringify({ error: 'Filename is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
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

    return new Response(JSON.stringify({ uploadUrl: result.url, key, expiresAt: result.expiresAt.toISOString() }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Presign error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Failed to generate presigned URL' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
