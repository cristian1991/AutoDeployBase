/**
 * Algolia Search Provider
 */

import type { SearchProvider } from './index';

export class AlgoliaProvider implements SearchProvider {
  private client: any;
  private adminClient: any;

  constructor() {
    if (!process.env.ALGOLIA_APP_ID || !process.env.ALGOLIA_SEARCH_KEY) {
      console.warn('Algolia credentials not configured');
    }
  }

  private async getClient() {
    if (!this.client) {
      const algoliasearch = (await import('algoliasearch')).default;
      this.client = algoliasearch(
        process.env.ALGOLIA_APP_ID!,
        process.env.ALGOLIA_SEARCH_KEY!
      );
    }
    return this.client;
  }

  private async getAdminClient() {
    if (!this.adminClient) {
      const algoliasearch = (await import('algoliasearch')).default;
      this.adminClient = algoliasearch(
        process.env.ALGOLIA_APP_ID!,
        process.env.ALGOLIA_ADMIN_KEY!
      );
    }
    return this.adminClient;
  }

  async search<T>(options: any): Promise<any> {
    const client = await this.getClient();
    const index = client.initIndex(options.index || 'default');
    
    const result = await index.search(options.query, {
      filters: this.buildFilters(options.filters),
      facets: options.facets,
      page: options.page || 0,
      hitsPerPage: options.hitsPerPage || 20,
      attributesToRetrieve: options.attributesToRetrieve,
      attributesToHighlight: options.attributesToHighlight,
    });

    return {
      hits: result.hits as T[],
      totalHits: result.nbHits,
      page: result.page,
      totalPages: result.nbPages,
      processingTimeMs: result.processingTimeMS,
      facets: result.facets,
    };
  }

  private buildFilters(filters?: Record<string, any>): string {
    if (!filters) return '';
    return Object.entries(filters)
      .map(([key, value]) => {
        if (Array.isArray(value)) {
          return `(${value.map(v => `${key}:"${v}"`).join(' OR ')})`;
        }
        return `${key}:"${value}"`;
      })
      .join(' AND ');
  }

  async indexDocuments(index: string, documents: any[]): Promise<void> {
    const client = await this.getAdminClient();
    const idx = client.initIndex(index);
    await idx.saveObjects(documents.map(doc => ({ objectID: doc.id, ...doc })));
  }

  async updateDocument(index: string, id: string, document: any): Promise<void> {
    const client = await this.getAdminClient();
    const idx = client.initIndex(index);
    await idx.partialUpdateObject({ objectID: id, ...document });
  }

  async deleteDocument(index: string, id: string): Promise<void> {
    const client = await this.getAdminClient();
    const idx = client.initIndex(index);
    await idx.deleteObject(id);
  }

  async clearIndex(index: string): Promise<void> {
    const client = await this.getAdminClient();
    const idx = client.initIndex(index);
    await idx.clearObjects();
  }

  async createIndex(index: string, settings?: any): Promise<void> {
    const client = await this.getAdminClient();
    const idx = client.initIndex(index);
    if (settings) {
      await idx.setSettings({
        searchableAttributes: settings.searchableAttributes,
        attributesForFaceting: settings.filterableAttributes,
        ranking: settings.sortableAttributes?.map((a: string) => `asc(${a})`),
      });
    }
  }
}
