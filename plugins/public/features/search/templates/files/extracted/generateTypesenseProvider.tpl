/**
 * Typesense Provider
 */

import type { SearchProvider } from './index';

export class TypesenseProvider implements SearchProvider {
  private client: any;

  constructor() {
    if (!process.env.TYPESENSE_API_KEY) {
      console.warn('Typesense API key not configured');
    }
  }

  private async getClient() {
    if (!this.client) {
      const Typesense = (await import('typesense')).default;
      this.client = new Typesense.Client({
        nodes: [{
          host: process.env.TYPESENSE_HOST || 'localhost',
          port: parseInt(process.env.TYPESENSE_PORT || '8108'),
          protocol: process.env.TYPESENSE_PROTOCOL || 'http',
        }],
        apiKey: process.env.TYPESENSE_API_KEY!,
        connectionTimeoutSeconds: 2,
      });
    }
    return this.client;
  }

  async search<T>(options: any): Promise<any> {
    const client = await this.getClient();
    const indexName = options.index || 'default';
    
    const result = await client.collections(indexName).documents().search({
      q: options.query,
      query_by: options.queryBy || '*',
      filter_by: this.buildFilters(options.filters),
      facet_by: options.facets?.join(','),
      page: (options.page || 0) + 1,
      per_page: options.hitsPerPage || 20,
    });

    return {
      hits: result.hits?.map((h: any) => h.document) as T[] || [],
      totalHits: result.found || 0,
      page: options.page || 0,
      totalPages: Math.ceil((result.found || 0) / (options.hitsPerPage || 20)),
      processingTimeMs: result.search_time_ms,
      facets: result.facet_counts?.reduce((acc: any, f: any) => {
        acc[f.field_name] = f.counts.reduce((c: any, v: any) => {
          c[v.value] = v.count;
          return c;
        }, {});
        return acc;
      }, {}),
    };
  }

  private buildFilters(filters?: Record<string, any>): string {
    if (!filters) return '';
    return Object.entries(filters)
      .map(([key, value]) => {
        if (Array.isArray(value)) {
          return `${key}:[${value.join(',')}]`;
        }
        return `${key}:=${value}`;
      })
      .join(' && ');
  }

  async indexDocuments(index: string, documents: any[]): Promise<void> {
    const client = await this.getClient();
    await client.collections(index).documents().import(documents, { action: 'upsert' });
  }

  async updateDocument(index: string, id: string, document: any): Promise<void> {
    const client = await this.getClient();
    await client.collections(index).documents(id).update(document);
  }

  async deleteDocument(index: string, id: string): Promise<void> {
    const client = await this.getClient();
    await client.collections(index).documents(id).delete();
  }

  async clearIndex(index: string): Promise<void> {
    const client = await this.getClient();
    await client.collections(index).delete();
  }

  async createIndex(index: string, settings?: any): Promise<void> {
    const client = await this.getClient();
    const fields = settings?.searchableAttributes?.map((attr: string) => ({
      name: attr,
      type: 'string',
    })) || [{ name: '.*', type: 'auto' }];
    
    try {
      await client.collections().create({
        name: index,
        fields,
        default_sorting_field: settings?.sortableAttributes?.[0],
      });
    } catch (e: any) {
      if (!e.message?.includes('already exists')) throw e;
    }
  }
}
