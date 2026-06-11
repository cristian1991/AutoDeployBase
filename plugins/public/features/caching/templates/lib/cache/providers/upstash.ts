/**
 * Upstash Redis Provider (Premium)
 *
 * Serverless Redis with REST API.
 * Configure via UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
 *
 * One-click setup: Set CACHE_PROVIDER=upstash and add your Upstash credentials
 */

import type { CacheProvider, CacheStats } from './index';

export class UpstashProvider implements CacheProvider {
  name = 'upstash';
  private client: any;

  constructor() {
    // Lazy initialization
  }

  private async getClient() {
    if (this.client) {
      return this.client;
    }

    const { Redis } = await import('@upstash/redis');
    this.client = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!
    });

    return this.client;
  }

  async get<T = any>(key: string): Promise<T | null> {
    const client = await this.getClient();
    return client.get<T>(key);
  }

  async set<T = any>(
    key: string,
    value: T,
    options?: { ttl?: number; tags?: string[] }
  ): Promise<boolean> {
    const client = await this.getClient();
    const ttl = options?.ttl || parseInt(process.env.CACHE_TTL || '3600');

    if (ttl > 0) {
      await client.setex(key, ttl, value);
    } else {
      await client.set(key, value);
    }

    return true;
  }

  async del(key: string): Promise<boolean> {
    const client = await this.getClient();
    const result = await client.del(key);
    return result > 0;
  }

  async has(key: string): Promise<boolean> {
    const client = await this.getClient();
    return (await client.exists(key)) === 1;
  }

  async mget<T = any>(keys: string[]): Promise<(T | null)[]> {
    const client = await this.getClient();
    return client.mget<T[]>(...keys);
  }

  async mset<T = any>(entries: Array<{ key: string; value: T; ttl?: number }>): Promise<boolean> {
    const client = await this.getClient();
    const pipeline = client.pipeline();

    for (const entry of entries) {
      const ttl = entry.ttl || parseInt(process.env.CACHE_TTL || '3600');
      if (ttl > 0) {
        pipeline.setex(entry.key, ttl, entry.value);
      } else {
        pipeline.set(entry.key, entry.value);
      }
    }

    await pipeline.exec();
    return true;
  }

  async invalidatePattern(pattern: string): Promise<number> {
    const client = await this.getClient();
    let cursor = 0;
    let count = 0;

    do {
      const [nextCursor, keys] = await client.scan(cursor, { match: pattern, count: 100 });
      cursor = nextCursor;

      if (keys.length > 0) {
        await client.del(...keys);
        count += keys.length;
      }
    } while (cursor !== 0);

    return count;
  }

  async clear(): Promise<boolean> {
    const client = await this.getClient();
    await client.flushdb();
    return true;
  }

  async getStats(): Promise<CacheStats> {
    const client = await this.getClient();
    const dbSize = await client.dbsize();

    return {
      provider: this.name,
      hits: 0, // Upstash doesn't expose this via REST
      misses: 0,
      keys: dbSize
    };
  }

  async verify(): Promise<boolean> {
    try {
      const client = await this.getClient();
      await client.ping();
      return true;
    } catch {
      return false;
    }
  }
}

export default UpstashProvider;
