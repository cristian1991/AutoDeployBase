/**
 * Cache Provider Factory
 *
 * Returns the appropriate cache provider based on configuration.
 */

import { MemoryProvider } from './memory';
import { RedisProvider } from './redis';
import { UpstashProvider } from './upstash';

export interface CacheProvider {
  name: string;
  get<T = any>(key: string): Promise<T | null>;
  set<T = any>(
    key: string,
    value: T,
    options?: { ttl?: number; tags?: string[] }
  ): Promise<boolean>;
  del(key: string): Promise<boolean>;
  has(key: string): Promise<boolean>;
  mget<T = any>(keys: string[]): Promise<(T | null)[]>;
  mset<T = any>(entries: Array<{ key: string; value: T; ttl?: number }>): Promise<boolean>;
  invalidatePattern(pattern: string): Promise<number>;
  clear(): Promise<boolean>;
  getStats(): Promise<CacheStats>;
  verify(): Promise<boolean>;
}

export interface CacheStats {
  provider: string;
  hits: number;
  misses: number;
  keys: number;
  memoryUsage?: number;
}

let cachedProvider: CacheProvider | null = null;

/**
 * Get the configured cache provider
 */
export function getProvider(): CacheProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const providerName = (process.env.CACHE_PROVIDER || 'memory').toLowerCase();

  switch (providerName) {
    case 'redis':
      if (!process.env.REDIS_URL) {
        console.warn('REDIS_URL not set, falling back to memory cache');
        cachedProvider = new MemoryProvider();
      } else {
        cachedProvider = new RedisProvider();
      }
      break;

    case 'upstash':
      if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
        console.warn('Upstash credentials not set, falling back to memory cache');
        cachedProvider = new MemoryProvider();
      } else {
        cachedProvider = new UpstashProvider();
      }
      break;

    case 'memory':
    default:
      cachedProvider = new MemoryProvider();
  }

  return cachedProvider;
}

/**
 * Clear the cached provider
 */
export function clearProviderCache(): void {
  cachedProvider = null;
}

export { MemoryProvider, RedisProvider, UpstashProvider };
