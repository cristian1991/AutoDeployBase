/**
 * Cache Middleware
 *
 * HTTP response caching for API routes.
 */

import { NextRequest, NextResponse } from 'next/server';
import { get, set } from '@/lib/cache/client';

interface CacheMiddlewareOptions {
  ttl?: number;
  keyGenerator?: (req: NextRequest) => string;
  shouldCache?: (req: NextRequest, res: NextResponse) => boolean;
}

/**
 * Create a caching middleware wrapper
 */
export function withCache(options: CacheMiddlewareOptions = {}) {
  const {
    ttl = 60,
    keyGenerator = defaultKeyGenerator,
    shouldCache = defaultShouldCache
  } = options;

  return function cacheMiddleware(handler: (req: NextRequest) => Promise<NextResponse>) {
    return async function (req: NextRequest): Promise<NextResponse> {
      // Only cache GET requests
      if (req.method !== 'GET') {
        return handler(req);
      }

      const cacheKey = keyGenerator(req);

      // Try to get from cache
      const cached = await get<CachedResponse>(cacheKey);
      if (cached) {
        return new NextResponse(cached.body, {
          status: cached.status,
          headers: {
            ...cached.headers,
            'X-Cache': 'HIT'
          }
        });
      }

      // Call handler
      const response = await handler(req);

      // Cache successful responses
      if (shouldCache(req, response)) {
        const body = await response.text();
        const headersObj: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          headersObj[key] = value;
        });

        await set<CachedResponse>(
          cacheKey,
          {
            body,
            status: response.status,
            headers: headersObj
          },
          { ttl }
        );

        return new NextResponse(body, {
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

interface CachedResponse {
  body: string;
  status: number;
  headers: Record<string, string>;
}

function defaultKeyGenerator(req: NextRequest): string {
  const url = new URL(req.url);
  return `cache:${url.pathname}${url.search}`;
}

function defaultShouldCache(req: NextRequest, res: NextResponse): boolean {
  return res.status >= 200 && res.status < 300;
}

export default withCache;
