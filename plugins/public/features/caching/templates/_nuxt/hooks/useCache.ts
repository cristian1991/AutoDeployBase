import { ref } from 'vue';

interface UseCacheOptions<T> {
  key: string;
  fetcher: () => Promise<T>;
  ttl?: number;
}

export function useCache<T>({ key, fetcher, ttl = 3600 }: UseCacheOptions<T>) {
  const data = ref<T | null>(null);
  const loading = ref(false);
  const error = ref<Error | null>(null);

  async function refresh() {
    loading.value = true;
    error.value = null;

    try {
      const cached = await $fetch<{ data: T | null }>(`/api/cache?key=${encodeURIComponent(key)}`);
      if (cached.data !== null) {
        data.value = cached.data;
        return;
      }

      const fresh = await fetcher();
      data.value = fresh;
      await $fetch('/api/cache', {
        method: 'POST',
        body: { key, value: fresh, ttl }
      });
    } catch (err) {
      error.value = err instanceof Error ? err : new Error('Failed to fetch');
    } finally {
      loading.value = false;
    }
  }

  async function invalidate() {
    await $fetch(`/api/cache?key=${encodeURIComponent(key)}`, { method: 'DELETE' });
    data.value = null;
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
