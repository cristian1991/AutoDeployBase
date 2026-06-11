'use client';

/**
 * React Hook for Cache Operations
 */

import { useState, useCallback } from 'react';

interface UseCacheOptions<T> {
  key: string;
  fetcher: () => Promise<T>;
  ttl?: number;
}

interface UseCacheResult<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
  invalidate: () => Promise<void>;
}

/**
 * Client-side cache hook with SWR-like behavior
 */
export function useCache<T>({ key, fetcher, ttl = 3600 }: UseCacheOptions<T>): UseCacheResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Try to get from server cache
      const cacheResponse = await fetch(`/api/cache?key=${encodeURIComponent(key)}`);
      if (cacheResponse.ok) {
        const cached = await cacheResponse.json();
        if (cached.data !== null) {
          setData(cached.data);
          setLoading(false);
          return;
        }
      }

      // Fetch fresh data
      const freshData = await fetcher();
      setData(freshData);

      // Store in cache
      await fetch('/api/cache', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value: freshData, ttl })
      });
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch'));
    } finally {
      setLoading(false);
    }
  }, [key, fetcher, ttl]);

  const invalidate = useCallback(async () => {
    await fetch(`/api/cache?key=${encodeURIComponent(key)}`, {
      method: 'DELETE'
    });
    setData(null);
  }, [key]);

  return {
    data,
    loading,
    error,
    refresh: fetchData,
    invalidate
  };
}

export default useCache;
