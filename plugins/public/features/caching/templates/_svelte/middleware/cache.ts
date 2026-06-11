// @ts-nocheck
import type { RequestEvent } from '@sveltejs/kit';
import { get, set } from '@/lib/cache/client';

interface CacheMiddlewareOptions {
  ttl?: number;
  keyGenerator?: (event: RequestEvent) => string;
  shouldCache?: (_event: RequestEvent, response: Response) => boolean;
}

interface CachedResponse {
  body: string;
  status: number;
  headers: Record<string, string>;
}

export function withCache(options: CacheMiddlewareOptions = {}) {
  const {
    ttl = 60,
    keyGenerator = defaultKeyGenerator,
    shouldCache = defaultShouldCache
  } = options;

  return function cacheMiddleware(handler: (event: RequestEvent) => Promise<Response>) {
    return async function (event: RequestEvent): Promise<Response> {
      if (event.request.method !== 'GET') {
        return handler(event);
      }

      const cacheKey = keyGenerator(event);
      const cached = await get<CachedResponse>(cacheKey);
      if (cached) {
        return new Response(cached.body, {
          status: cached.status,
          headers: {
            ...cached.headers,
            'X-Cache': 'HIT'
          }
        });
      }

      const response = await handler(event);
      if (shouldCache(event, response)) {
        const body = await response.text();
        const headers = Object.fromEntries(response.headers.entries());
        await set<CachedResponse>(cacheKey, { body, status: response.status, headers }, { ttl });
        return new Response(body, {
          status: response.status,
          headers: {
            ...headers,
            'X-Cache': 'MISS'
          }
        });
      }

      return response;
    };
  };
}

function defaultKeyGenerator(event: RequestEvent): string {
  return `cache:${event.url.pathname}${event.url.search}`;
}

function defaultShouldCache(_event: RequestEvent, response: Response): boolean {
  return response.status >= 200 && response.status < 300;
}

export default withCache;
