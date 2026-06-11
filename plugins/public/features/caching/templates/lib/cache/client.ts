/**
 * Cache Client
 *
 * Unified caching interface supporting multiple providers.
 * Free: In-memory LRU cache
 * Premium: Redis, Upstash
 */

import { getProvider } from './providers';

export interface CacheOptions {
  ttl?: number; // seconds
  tags?: string[];
}

/**
 * Get a value from cache
 */
export async function get<T = any>(key: string): Promise<T | null> {
  const provider = getProvider();
  return provider.get<T>(key);
}

/**
 * Set a value in cache
 */
export async function set<T = any>(
  key: string,
  value: T,
  options?: CacheOptions
): Promise<boolean> {
  const provider = getProvider();
  return provider.set(key, value, options);
}

/**
 * Delete a value from cache
 */
export async function del(key: string): Promise<boolean> {
  const provider = getProvider();
  return provider.del(key);
}

/**
 * Check if a key exists
 */
export async function has(key: string): Promise<boolean> {
  const provider = getProvider();
  return provider.has(key);
}

/**
 * Get multiple values
 */
export async function mget<T = any>(keys: string[]): Promise<(T | null)[]> {
  const provider = getProvider();
  return provider.mget<T>(keys);
}

/**
 * Set multiple values
 */
export async function mset<T = any>(
  entries: Array<{ key: string; value: T; ttl?: number }>
): Promise<boolean> {
  const provider = getProvider();
  return provider.mset(entries);
}

/**
 * Delete all keys matching a pattern
 */
export async function invalidatePattern(pattern: string): Promise<number> {
  const provider = getProvider();
  return provider.invalidatePattern(pattern);
}

/**
 * Clear all cache
 */
export async function clear(): Promise<boolean> {
  const provider = getProvider();
  return provider.clear();
}

/**
 * Get cache stats
 */
export async function getStats(): Promise<CacheStats> {
  const provider = getProvider();
  return provider.getStats();
}

export interface CacheStats {
  provider: string;
  hits: number;
  misses: number;
  keys: number;
  memoryUsage?: number;
}

/**
 * Cache wrapper for async functions
 */
export async function cached<T>(
  key: string,
  fn: () => Promise<T>,
  options?: CacheOptions
): Promise<T> {
  const cachedValue = await get<T>(key);
  if (cachedValue !== null) {
    return cachedValue;
  }

  const value = await fn();
  await set(key, value, options);
  return value;
}

/**
 * Verify cache configuration
 */
export async function verifyCache(): Promise<{ valid: boolean; provider: string; error?: string }> {
  const provider = getProvider();
  try {
    const isValid = await provider.verify();
    return { valid: isValid, provider: provider.name };
  } catch (error) {
    return {
      valid: false,
      provider: provider.name,
      error: error instanceof Error ? error.message : 'Verification failed'
    };
  }
}

export default {
  get,
  set,
  del,
  has,
  mget,
  mset,
  invalidatePattern,
  clear,
  getStats,
  cached,
  verifyCache
};
