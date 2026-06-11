// @ts-nocheck
import { get, set } from '@/lib/cache/client';

interface CacheMiddlewareOptions {
  ttl?: number;
  keyGenerator?: (request: Request) => string;
  shouldCache?: (_request: Request, response: Response) => boolean;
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

  return function cacheMiddleware(handler: (request: Request) => Promise<Response>) {
    return async function (request: Request): Promise<Response> {
      if (request.method !== 'GET') {
        return handler(request);
      }

      const cacheKey = keyGenerator(request);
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

      const response = await handler(request);
      if (shouldCache(request, response)) {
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

function defaultKeyGenerator(request: Request): string {
  const url = new URL(request.url);
  return `cache:${url.pathname}${url.search}`;
}

function defaultShouldCache(_request: Request, response: Response): boolean {
  return response.status >= 200 && response.status < 300;
}

export default withCache;
