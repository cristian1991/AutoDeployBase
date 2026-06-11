/**
 * Meilisearch Provider
 */

import type { SearchProvider } from './index';

export class MeilisearchProvider implements SearchProvider {
  private client: any;

  constructor() {
    if (!process.env.MEILISEARCH_HOST) {
      console.warn('Meilisearch host not configured, using default');
    }
  }

  private async getClient() {
    if (!this.client) {
      const { MeiliSearch } = await import('meilisearch');
      this.client = new MeiliSearch({
        host: process.env.MEILISEARCH_HOST || 'http://localhost:7700',
        apiKey: process.env.MEILISEARCH_API_KEY,
      });
    }
    return this.client;
  }

  async search<T>(options: any): Promise<any> {
    const client = await this.getClient();
    const index = client.index(options.index || 'default');
    
    const result = await index.search(options.query, {
      filter: this.buildFilters(options.filters),
      facets: options.facets,
      offset: (options.page || 0) * (options.hitsPerPage || 20),
      limit: options.hitsPerPage || 20,
      attributesToRetrieve: options.attributesToRetrieve,
      attributesToHighlight: options.attributesToHighlight,
    });

    const hitsPerPage = options.hitsPerPage || 20;
    return {
      hits: result.hits as T[],
      totalHits: result.estimatedTotalHits || result.totalHits || 0,
      page: options.page || 0,
      totalPages: Math.ceil((result.estimatedTotalHits || 0) / hitsPerPage),
      processingTimeMs: result.processingTimeMs,
      facets: result.facetDistribution,
    };
  }

  private buildFilters(filters?: Record<string, any>): string[] {
    if (!filters) return [];
    return Object.entries(filters).map(([key, value]) => {
      if (Array.isArray(value)) {
        return value.map(v => `${key} = "${v}"`).join(' OR ');
      }
      return `${key} = "${value}"`;
    });
  }

  async indexDocuments(index: string, documents: any[]): Promise<void> {
    const client = await this.getClient();
    const idx = client.index(index);
    await idx.addDocuments(documents.map(doc => ({ ...doc, id: doc.id })));
  }

  async updateDocument(index: string, id: string, document: any): Promise<void> {
    const client = await this.getClient();
    const idx = client.index(index);
    await idx.updateDocuments([{ id, ...document }]);
  }

  async deleteDocument(index: string, id: string): Promise<void> {
    const client = await this.getClient();
    const idx = client.index(index);
    await idx.deleteDocument(id);
  }

  async clearIndex(index: string): Promise<void> {
    const client = await this.getClient();
    const idx = client.index(index);
    await idx.deleteAllDocuments();
  }

  async createIndex(index: string, settings?: any): Promise<void> {
    const client = await this.getClient();
    const idx = client.index(index);
    
    if (settings) {
      await idx.updateSettings({
        searchableAttributes: settings.searchableAttributes,
        filterableAttributes: settings.filterableAttributes,
        sortableAttributes: settings.sortableAttributes,
      });
    }
  }
}
