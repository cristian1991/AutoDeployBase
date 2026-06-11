// @ts-nocheck
import type { APIRoute } from 'astro';
import { search } from '../../lib/search/client';

export const GET: APIRoute = async ({ url }) => {
  try {
    const query = url.searchParams.get('q') || '';
    const index = url.searchParams.get('index') || 'default';
    const page = parseInt(url.searchParams.get('page') || '0', 10);
    const hitsPerPage = parseInt(url.searchParams.get('limit') || '20', 10);

    const filters = {};
    for (const [key, value] of url.searchParams.entries()) {
      if (!['q', 'index', 'page', 'limit'].includes(key)) {
        filters[key] = value;
      }
    }

    const results = await search({
      query,
      index,
      filters: Object.keys(filters).length > 0 ? filters : undefined,
      page,
      hitsPerPage
    });

    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Search error:', error);
    return new Response(JSON.stringify({ error: 'Search failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
