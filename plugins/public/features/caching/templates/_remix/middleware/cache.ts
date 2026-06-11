/**
 * Cache Middleware (Remix)
 */

import { get, set } from '@/lib/cache/client';

interface CacheMiddlewareOptions {
  ttl?: number;
  keyGenerator?: (req: Request) => string;
  shouldCache?: (req: Request, res: Response) => boolean;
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

  return function cacheMiddleware(handler: (req: Request) => Promise<Response>) {
    return async function (req: Request): Promise<Response> {
      if (req.method !== 'GET') {
        return handler(req);
      }

      const cacheKey = keyGenerator(req);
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

      const response = await handler(req);

      if (shouldCache(req, response)) {
        const body = await response.text();
        const headersObj: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          headersObj[key] = value;
        });

        await set<CachedResponse>(cacheKey, { body, status: response.status, headers: headersObj }, { ttl });

        return new Response(body, {
          status: response.status,
          headers: {
            ...headersObj,
            'X-Cache': 'MISS'
          }
        });
      }

      return response;
    };
  };
}

function defaultKeyGenerator(req: Request): string {
  const url = new URL(req.url);
  return `cache:${url.pathname}${url.search}`;
}

function defaultShouldCache(_req: Request, res: Response): boolean {
  return res.status >= 200 && res.status < 300;
}

export default withCache;
