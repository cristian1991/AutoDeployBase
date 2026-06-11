import { defineEventHandler, readBody } from 'h3';
import { indexDocuments, deleteDocument } from '@/lib/search/indexer';

export default defineEventHandler(async (event) => {
  try {
    if (event.node.req.method === 'POST') {
      const { index, documents } = await readBody(event);
      if (!index || !documents || !Array.isArray(documents)) {
        event.node.res.statusCode = 400;
        return { error: 'index and documents array required' };
      }
      await indexDocuments(index, documents);
      return { success: true, indexed: documents.length };
    }

    if (event.node.req.method === 'DELETE') {
      const { index, id } = await readBody(event);
      if (!index || !id) {
        event.node.res.statusCode = 400;
        return { error: 'index and id required' };
      }
      await deleteDocument(index, id);
      return { success: true };
    }

    event.node.res.statusCode = 405;
    return { error: 'Method not allowed' };
  } catch (error) {
    console.error('Index route error:', error);
    event.node.res.statusCode = 500;
    return { error: 'Indexing failed' };
  }
});
