import { json } from '@remix-run/node';
import { deleteFile, getFileInfo } from '~/plugins/feature-file-storage/lib/storage/client';

export async function loader({ params }: { params: { key?: string } }) {
  try {
    const key = params.key;
    if (!key) {
      return json({ error: 'File key is required' }, { status: 400 });
    }

    const decodedKey = decodeURIComponent(key);
    const info = await getFileInfo(decodedKey);

    if (!info) {
      return json({ error: 'File not found' }, { status: 404 });
    }

    return json(info);
  } catch (error) {
    console.error('Get info error:', error);
    return json(
      { error: error instanceof Error ? error.message : 'Failed to get file info' },
      { status: 500 }
    );
  }
}

export async function action({ request, params }: { request: Request; params: { key?: string } }) {
  try {
    const key = params.key;
    if (!key) {
      return json({ error: 'File key is required' }, { status: 400 });
    }

    if (request.method !== 'DELETE') {
      return json({ error: 'Method not allowed' }, { status: 405 });
    }

    const decodedKey = decodeURIComponent(key);
    const success = await deleteFile(decodedKey);

    if (!success) {
      return json({ error: 'File not found' }, { status: 404 });
    }

    return json({ success: true });
  } catch (error) {
    console.error('Delete error:', error);
    return json({ error: error instanceof Error ? error.message : 'Delete failed' }, { status: 500 });
  }
}
