import { defineEventHandler } from 'h3';
import { deleteFile, getFileInfo } from '~/plugins/feature-file-storage/lib/storage/client';

export default defineEventHandler(async (event: any) => {
  try {
    const key = event.context.params?.key;
    if (!key) {
      event.node.res.statusCode = 400;
      return { error: 'File key is required' };
    }

    const decodedKey = decodeURIComponent(key);

    if (event.node.req.method === 'GET') {
      const info = await getFileInfo(decodedKey);
      if (!info) {
        event.node.res.statusCode = 404;
        return { error: 'File not found' };
      }
      return info;
    }

    if (event.node.req.method === 'DELETE') {
      const success = await deleteFile(decodedKey);
      if (!success) {
        event.node.res.statusCode = 404;
        return { error: 'File not found' };
      }
      return { success: true };
    }

    event.node.res.statusCode = 405;
    return { error: 'Method not allowed' };
  } catch (error) {
    console.error('File route error:', error);
    event.node.res.statusCode = 500;
    return { error: error instanceof Error ? error.message : 'Request failed' };
  }
});
