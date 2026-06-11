import { defineEventHandler, getQuery } from 'h3';
import { search } from '@/lib/search/client';

export default defineEventHandler(async (event) => {
  try {
    const queryParams = getQuery(event);
    const query = String(queryParams.q || '');
    const index = String(queryParams.index || 'default');
    const page = parseInt(String(queryParams.page || '0'));
    const hitsPerPage = parseInt(String(queryParams.limit || '20'));

    const filters: Record<string, any> = {};
    for (const [key, value] of Object.entries(queryParams)) {
      if (!['q', 'index', 'page', 'limit'].includes(key)) {
        filters[key] = value;
      }
    }

    const results = await search({
      query,
      index,
      filters: Object.keys(filters).length > 0 ? filters : undefined,
      page,
      hitsPerPage,
    });

    return results;
  } catch (error) {
    console.error('Search error:', error);
    event.node.res.statusCode = 500;
    return { error: 'Search failed' };
  }
});
