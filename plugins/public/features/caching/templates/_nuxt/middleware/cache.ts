/**
 * Cache Middleware (Nuxt)
 */

import type { H3Event } from 'h3';
import { setHeader } from 'h3';
import { get, set } from '@/lib/cache/client';

interface CacheMiddlewareOptions {
  ttl?: number;
  keyGenerator?: (event: H3Event) => string;
  shouldCache?: (_event: H3Event, payload: any) => boolean;
}

interface CachedResponse {
  body: any;
  status: number;
}

export function withCache(options: CacheMiddlewareOptions = {}) {
  const { ttl = 60, keyGenerator = defaultKeyGenerator, shouldCache = defaultShouldCache } = options;

  return function cacheMiddleware(handler: (event: H3Event) => Promise<any>) {
    return async function (event: H3Event): Promise<any> {
      if ((event.node.req.method || 'GET') !== 'GET') {
        return handler(event);
      }

      const cacheKey = keyGenerator(event);
      const cached = await get<CachedResponse>(cacheKey);
      if (cached) {
        event.node.res.statusCode = cached.status;
        setHeader(event, 'X-Cache', 'HIT');
        return cached.body;
      }

      const payload = await handler(event);
      const status = event.node.res.statusCode || 200;
      if (shouldCache(event, payload)) {
        await set<CachedResponse>(cacheKey, { body: payload, status }, { ttl });
        setHeader(event, 'X-Cache', 'MISS');
      }

      return payload;
    };
  };
}

function defaultKeyGenerator(event: H3Event): string {
  return `cache:${event.node.req.url || '/'}`;
}

function defaultShouldCache(_event: H3Event, _payload: any): boolean {
  return true;
}

export default withCache;
