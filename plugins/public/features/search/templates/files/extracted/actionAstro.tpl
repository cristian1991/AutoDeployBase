// @ts-nocheck
import type { APIRoute } from 'astro';
import { deleteDocument, indexDocuments } from '../../../lib/search/indexer';

export const POST: APIRoute = async ({ request }) => {
  try {
    const { index, documents } = await request.json();
    if (!index || !documents || !Array.isArray(documents)) {
      return new Response(JSON.stringify({ error: 'index and documents array required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await indexDocuments(index, documents);
    return new Response(JSON.stringify({ success: true, indexed: documents.length }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Index route error:', error);
    return new Response(JSON.stringify({ error: 'Indexing failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

export const DELETE: APIRoute = async ({ request }) => {
  try {
    const { index, id } = await request.json();
    if (!index || !id) {
      return new Response(JSON.stringify({ error: 'index and id required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await deleteDocument(index, id);
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Index route error:', error);
    return new Response(JSON.stringify({ error: 'Indexing failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
