/**
 * Search Provider Registry
 */

import { AlgoliaProvider } from './algolia';
import { MeilisearchProvider } from './meilisearch';
import { TypesenseProvider } from './typesense';

export interface SearchProvider {
  search<T>(options: any): Promise<any>;
  indexDocuments(index: string, documents: any[]): Promise<void>;
  updateDocument(index: string, id: string, document: any): Promise<void>;
  deleteDocument(index: string, id: string): Promise<void>;
  clearIndex(index: string): Promise<void>;
  createIndex(index: string, settings?: any): Promise<void>;
}

const providers: Record<string, () => SearchProvider> = {
  algolia: () => new AlgoliaProvider(),
  meilisearch: () => new MeilisearchProvider(),
  typesense: () => new TypesenseProvider(),
};

let cachedProvider: SearchProvider | null = null;

export function getProvider(): SearchProvider {
  if (cachedProvider) return cachedProvider;
  
  const providerName = process.env.SEARCH_PROVIDER || 'meilisearch';
  const factory = providers[providerName];
  
  if (!factory) {
    throw new Error(`Unknown search provider: ${providerName}`);
  }
  
  cachedProvider = factory();
  return cachedProvider;
}

export function getAvailableProviders(): string[] {
  return Object.keys(providers);
}
