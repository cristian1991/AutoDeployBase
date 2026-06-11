// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { deleteDocument, indexDocuments } from '../../../../../lib/search/indexer';

export const POST: RequestHandler = async ({ request }) => {
  try {
    const { index, documents } = await request.json();
    if (!index || !documents || !Array.isArray(documents)) {
      return json({ error: 'index and documents array required' }, { status: 400 });
    }

    await indexDocuments(index, documents);
    return json({ success: true, indexed: documents.length });
  } catch (error) {
    console.error('Index route error:', error);
    return json({ error: 'Indexing failed' }, { status: 500 });
  }
};

export const DELETE: RequestHandler = async ({ request }) => {
  try {
    const { index, id } = await request.json();
    if (!index || !id) {
      return json({ error: 'index and id required' }, { status: 400 });
    }

    await deleteDocument(index, id);
    return json({ success: true });
  } catch (error) {
    console.error('Index route error:', error);
    return json({ error: 'Indexing failed' }, { status: 500 });
  }
};
