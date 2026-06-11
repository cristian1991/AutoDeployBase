import { defineEventHandler, readMultipartFormData } from 'h3';
import { uploadFile } from '~/plugins/feature-file-storage/lib/storage/client';

export default defineEventHandler(async (event: any) => {
  try {
    if (event.node.req.method !== 'POST') {
      event.node.res.statusCode = 405;
      return { error: 'Method not allowed' };
    }

    const formData = await readMultipartFormData(event);
    const filePart = formData?.find(p => p.name === 'file');

    if (!filePart || !filePart.filename || !filePart.data) {
      event.node.res.statusCode = 400;
      return { error: 'No file provided' };
    }

    const maxSize = parseInt(process.env.MAX_FILE_SIZE || '10485760', 10);
    if (filePart.data.length > maxSize) {
      event.node.res.statusCode = 400;
      return { error: `File too large. Maximum size is ${Math.round(maxSize / 1024 / 1024)}MB` };
    }

    const result = await uploadFile({
      file: filePart.data,
      filename: filePart.filename,
      contentType: filePart.type || 'application/octet-stream'
    });

    return result;
  } catch (error) {
    console.error('Upload error:', error);
    event.node.res.statusCode = 500;
    return { error: error instanceof Error ? error.message : 'Upload failed' };
  }
});
