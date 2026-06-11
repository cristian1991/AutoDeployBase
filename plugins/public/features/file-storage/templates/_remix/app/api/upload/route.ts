import { json } from '@remix-run/node';
import { uploadFile } from '~/plugins/feature-file-storage/lib/storage/client';

export async function action({ request }: { request: Request }) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return json({ error: 'No file provided' }, { status: 400 });
    }

    const maxSize = parseInt(process.env.MAX_FILE_SIZE || '10485760', 10);
    if (file.size > maxSize) {
      return json(
        { error: `File too large. Maximum size is ${Math.round(maxSize / 1024 / 1024)}MB` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const result = await uploadFile({
      file: buffer,
      filename: file.name,
      contentType: file.type,
      isPublic: formData.get('public') === 'true'
    });

    return json(result);
  } catch (error) {
    console.error('Upload error:', error);
    return json({ error: error instanceof Error ? error.message : 'Upload failed' }, { status: 500 });
  }
}
