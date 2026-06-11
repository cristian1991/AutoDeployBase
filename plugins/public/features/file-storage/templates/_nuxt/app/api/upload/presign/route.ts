import { defineEventHandler, readBody } from 'h3';
import { getPresignedUrl } from '~/plugins/feature-file-storage/lib/storage/client';

export default defineEventHandler(async (event: any) => {
  try {
    if (event.node.req.method !== 'POST') {
      event.node.res.statusCode = 405;
      return { error: 'Method not allowed' };
    }

    const body = await readBody(event);
    const { filename, contentType } = body || {};

    if (!filename) {
      event.node.res.statusCode = 400;
      return { error: 'Filename is required' };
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

    return {
      uploadUrl: result.url,
      key,
      expiresAt: result.expiresAt.toISOString()
    };
  } catch (error) {
    console.error('Presign error:', error);
    event.node.res.statusCode = 500;
    return { error: error instanceof Error ? error.message : 'Failed to generate presigned URL' };
  }
});
