/**
 * Redis Cache Provider (Premium)
 *
 * Full-featured Redis caching.
 * Configure via REDIS_URL
 *
 * One-click setup: Set CACHE_PROVIDER=redis and add your Redis URL
 */

import type { CacheProvider, CacheStats } from './index';

export class RedisProvider implements CacheProvider {
  name = 'redis';
  private client: any;
  private connected = false;

  constructor() {
    // Lazy initialization
  }

  private async getClient() {
    if (this.client && this.connected) {
      return this.client;
    }

    const Redis = (await import('ioredis')).default;
    this.client = new Redis(process.env.REDIS_URL!, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true
    });

    await this.client.connect();
    this.connected = true;
    return this.client;
  }

  async get<T = any>(key: string): Promise<T | null> {
    const client = await this.getClient();
    const value = await client.get(key);
    if (!value) return null;

    try {
      return JSON.parse(value) as T;
    } catch {
      return value as T;
    }
  }

  async set<T = any>(
    key: string,
    value: T,
    options?: { ttl?: number; tags?: string[] }
  ): Promise<boolean> {
    const client = await this.getClient();
    const ttl = options?.ttl || parseInt(process.env.CACHE_TTL || '3600');
    const serialized = JSON.stringify(value);

    if (ttl > 0) {
      await client.setex(key, ttl, serialized);
    } else {
      await client.set(key, serialized);
    }

    // Store tags for invalidation
    if (options?.tags?.length) {
      for (const tag of options.tags) {
        await client.sadd(`tag:${tag}`, key);
      }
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
    const values = await client.mget(keys);

    return values.map((value: string | null) => {
      if (!value) return null;
      try {
        return JSON.parse(value) as T;
      } catch {
        return value as T;
      }
    });
  }

  async mset<T = any>(entries: Array<{ key: string; value: T; ttl?: number }>): Promise<boolean> {
    const client = await this.getClient();
    const pipeline = client.pipeline();

    for (const entry of entries) {
      const ttl = entry.ttl || parseInt(process.env.CACHE_TTL || '3600');
      const serialized = JSON.stringify(entry.value);

      if (ttl > 0) {
        pipeline.setex(entry.key, ttl, serialized);
      } else {
        pipeline.set(entry.key, serialized);
      }
    }

    await pipeline.exec();
    return true;
  }

  async invalidatePattern(pattern: string): Promise<number> {
    const client = await this.getClient();
    let cursor = '0';
    let count = 0;

    do {
      const [nextCursor, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;

      if (keys.length > 0) {
        await client.del(...keys);
        count += keys.length;
      }
    } while (cursor !== '0');

    return count;
  }

  async clear(): Promise<boolean> {
    const client = await this.getClient();
    await client.flushdb();
    return true;
  }

  async getStats(): Promise<CacheStats> {
    const client = await this.getClient();
    const info = await client.info('stats');
    const keyspace = await client.info('keyspace');

    // Parse info
    const hitsMatch = info.match(/keyspace_hits:(\d+)/);
    const missesMatch = info.match(/keyspace_misses:(\d+)/);
    const keysMatch = keyspace.match(/keys=(\d+)/);

    return {
      provider: this.name,
      hits: hitsMatch ? parseInt(hitsMatch[1]) : 0,
      misses: missesMatch ? parseInt(missesMatch[1]) : 0,
      keys: keysMatch ? parseInt(keysMatch[1]) : 0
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

export default RedisProvider;
