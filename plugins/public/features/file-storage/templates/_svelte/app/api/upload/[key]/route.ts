// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { deleteFile, getFileInfo } from '../../../../../../lib/storage/client';

export const DELETE: RequestHandler = async ({ params }) => {
  try {
    const key = params.key;
    if (!key) {
      return json({ error: 'File key is required' }, { status: 400 });
    }

    const decodedKey = decodeURIComponent(key);
    const success = await deleteFile(decodedKey);
    return success ? json({ success: true }) : json({ error: 'File not found' }, { status: 404 });
  } catch (error) {
    console.error('Delete error:', error);
    return json({ error: error instanceof Error ? error.message : 'Delete failed' }, { status: 500 });
  }
};

export const GET: RequestHandler = async ({ params }) => {
  try {
    const key = params.key;
    const decodedKey = decodeURIComponent(key || '');
    const info = await getFileInfo(decodedKey);
    return info ? json(info) : json({ error: 'File not found' }, { status: 404 });
  } catch (error) {
    console.error('Get info error:', error);
    return json({ error: error instanceof Error ? error.message : 'Failed to get file info' }, { status: 500 });
  }
};
