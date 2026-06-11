import { json } from '@remix-run/node';
import { indexDocuments, deleteDocument } from '@/lib/search/indexer';

export async function action({ request }: { request: Request }) {
  try {
    if (request.method === 'POST') {
      const { index, documents } = await request.json();
      if (!index || !documents || !Array.isArray(documents)) {
        return json({ error: 'index and documents array required' }, { status: 400 });
      }
      await indexDocuments(index, documents);
      return json({ success: true, indexed: documents.length });
    }

    if (request.method === 'DELETE') {
      const { index, id } = await request.json();
      if (!index || !id) {
        return json({ error: 'index and id required' }, { status: 400 });
      }
      await deleteDocument(index, id);
      return json({ success: true });
    }

    return json({ error: 'Method not allowed' }, { status: 405 });
  } catch (error) {
    console.error('Index route error:', error);
    return json({ error: 'Indexing failed' }, { status: 500 });
  }
}
