/**
 * In-Memory Cache Provider (Free)
 *
 * LRU cache with TTL support.
 * Perfect for development and single-instance deployments.
 */

import type { CacheProvider, CacheStats } from './index';

interface CacheEntry<T> {
  value: T;
  expiresAt: number | null;
  tags?: string[];
}

export class MemoryProvider implements CacheProvider {
  name = 'memory';
  private cache = new Map<string, CacheEntry<any>>();
  private maxSize: number;
  private hits = 0;
  private misses = 0;

  constructor(maxSize = 1000) {
    this.maxSize = maxSize;
  }

  async get<T = any>(key: string): Promise<T | null> {
    const entry = this.cache.get(key);

    if (!entry) {
      this.misses++;
      return null;
    }

    // Check expiration
    if (entry.expiresAt && entry.expiresAt < Date.now()) {
      this.cache.delete(key);
      this.misses++;
      return null;
    }

    this.hits++;
    return entry.value as T;
  }

  async set<T = any>(
    key: string,
    value: T,
    options?: { ttl?: number; tags?: string[] }
  ): Promise<boolean> {
    // Evict oldest entries if at capacity
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    const ttl = options?.ttl || parseInt(process.env.CACHE_TTL || '3600');
    const expiresAt = ttl > 0 ? Date.now() + ttl * 1000 : null;

    this.cache.set(key, {
      value,
      expiresAt,
      tags: options?.tags
    });

    return true;
  }

  async del(key: string): Promise<boolean> {
    return this.cache.delete(key);
  }

  async has(key: string): Promise<boolean> {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (entry.expiresAt && entry.expiresAt < Date.now()) {
      this.cache.delete(key);
      return false;
    }
    return true;
  }

  async mget<T = any>(keys: string[]): Promise<(T | null)[]> {
    return Promise.all(keys.map(key => this.get<T>(key)));
  }

  async mset<T = any>(entries: Array<{ key: string; value: T; ttl?: number }>): Promise<boolean> {
    for (const entry of entries) {
      await this.set(entry.key, entry.value, { ttl: entry.ttl });
    }
    return true;
  }

  async invalidatePattern(pattern: string): Promise<number> {
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    let count = 0;

    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
        count++;
      }
    }

    return count;
  }

  async clear(): Promise<boolean> {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
    return true;
  }

  async getStats(): Promise<CacheStats> {
    // Clean expired entries
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt && entry.expiresAt < now) {
        this.cache.delete(key);
      }
    }

    return {
      provider: this.name,
      hits: this.hits,
      misses: this.misses,
      keys: this.cache.size
    };
  }

  async verify(): Promise<boolean> {
    return true;
  }
}

export default MemoryProvider;
