import { NextResponse } from 'next/server';
import { search } from '@/lib/search/client';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';
    const index = searchParams.get('index') || 'default';
    const page = parseInt(searchParams.get('page') || '0');
    const hitsPerPage = parseInt(searchParams.get('limit') || '20');

    const filters: Record<string, any> = {};
    searchParams.forEach((value, key) => {
      if (!['q', 'index', 'page', 'limit'].includes(key)) {
        filters[key] = value;
      }
    });

    const results = await search({
      query,
      index,
      filters: Object.keys(filters).length > 0 ? filters : undefined,
      page,
      hitsPerPage,
    });

    return NextResponse.json(results);
  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json(
      { error: 'Search failed' },
      { status: 500 }
    );
  }
}
