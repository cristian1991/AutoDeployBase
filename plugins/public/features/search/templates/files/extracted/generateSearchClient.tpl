/**
 * Search Client
 * Unified interface for search operations
 */

import { getProvider } from './providers';

export interface SearchOptions {
  query: string;
  index?: string;
  filters?: Record<string, any>;
  facets?: string[];
  page?: number;
  hitsPerPage?: number;
  attributesToRetrieve?: string[];
  attributesToHighlight?: string[];
}

export interface SearchResult<T = any> {
  hits: T[];
  totalHits: number;
  page: number;
  totalPages: number;
  processingTimeMs: number;
  facets?: Record<string, Record<string, number>>;
}

export async function search<T = any>(options: SearchOptions): Promise<SearchResult<T>> {
  const provider = getProvider();
  return provider.search<T>(options);
}

export async function searchWithFilters<T = any>(
  query: string,
  filters: Record<string, any>,
  options?: Partial<SearchOptions>
): Promise<SearchResult<T>> {
  return search<T>({
    query,
    filters,
    ...options,
  });
}

export function getSearchClient() {
  return getProvider();
}
