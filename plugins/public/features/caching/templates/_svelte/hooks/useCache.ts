// @ts-nocheck
import { writable } from 'svelte/store';

interface UseCacheOptions<T> {
  key: string;
  fetcher: () => Promise<T>;
  ttl?: number;
}

export function useCache<T>({ key, fetcher, ttl = 3600 }: UseCacheOptions<T>) {
  const data = writable<T | null>(null);
  const loading = writable(false);
  const error = writable<Error | null>(null);

  async function refresh() {
    loading.set(true);
    error.set(null);

    try {
      const cacheResponse = await fetch(`/api/cache?key=${encodeURIComponent(key)}`);
      if (cacheResponse.ok) {
        const cached = await cacheResponse.json();
        if (cached.data !== null) {
          data.set(cached.data);
          loading.set(false);
          return;
        }
      }

      const freshData = await fetcher();
      data.set(freshData);
      await fetch('/api/cache', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value: freshData, ttl })
      });
    } catch (err) {
      error.set(err instanceof Error ? err : new Error('Failed to fetch'));
    } finally {
      loading.set(false);
    }
  }

  async function invalidate() {
    await fetch(`/api/cache?key=${encodeURIComponent(key)}`, { method: 'DELETE' });
    data.set(null);
  }

  return {
    data,
    loading,
    error,
    refresh,
    invalidate
  };
}

export default useCache;
