// @ts-nocheck
import { get, set } from '@/lib/cache/client';

interface RateLimitOptions {
  windowMs?: number;
  maxRequests?: number;
  keyGenerator?: (request: Request) => string;
  message?: string;
}

interface RateLimitInfo {
  count: number;
  resetAt: number;
}

export function withRateLimit(options: RateLimitOptions = {}) {
  const {
    windowMs = 60000,
    maxRequests = 100,
    keyGenerator = defaultKeyGenerator,
    message = 'Too many requests, please try again later.'
  } = options;

  return function rateLimitMiddleware(handler: (request: Request) => Promise<Response>) {
    return async function (request: Request): Promise<Response> {
      const key = `ratelimit:${keyGenerator(request)}`;
      const info = await get<RateLimitInfo>(key);
      const now = Date.now();

      if (!info || info.resetAt < now) {
        await set<RateLimitInfo>(key, { count: 1, resetAt: now + windowMs }, { ttl: Math.ceil(windowMs / 1000) });
      } else if (info.count >= maxRequests) {
        return new Response(JSON.stringify({ error: message }), {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'X-RateLimit-Limit': String(maxRequests),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(info.resetAt),
            'Retry-After': String(Math.ceil((info.resetAt - now) / 1000))
          }
        });
      } else {
        await set<RateLimitInfo>(key, { count: info.count + 1, resetAt: info.resetAt }, { ttl: Math.ceil((info.resetAt - now) / 1000) });
      }

      const response = await handler(request);
      const currentInfo = await get<RateLimitInfo>(key);
      if (currentInfo) {
        const headers = new Headers(response.headers);
        headers.set('X-RateLimit-Limit', String(maxRequests));
        headers.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - currentInfo.count)));
        headers.set('X-RateLimit-Reset', String(currentInfo.resetAt));
        return new Response(response.body, { status: response.status, headers });
      }

      return response;
    };
  };
}

function defaultKeyGenerator(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

export async function checkRateLimit(identifier: string, maxRequests = 100, windowMs = 60000) {
  const key = `ratelimit:${identifier}`;
  const now = Date.now();
  const info = await get<RateLimitInfo>(key);

  if (!info || info.resetAt < now) {
    await set<RateLimitInfo>(key, { count: 1, resetAt: now + windowMs }, { ttl: Math.ceil(windowMs / 1000) });
    return { allowed: true, remaining: maxRequests - 1, resetAt: now + windowMs };
  }

  if (info.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: info.resetAt };
  }

  await set<RateLimitInfo>(key, { count: info.count + 1, resetAt: info.resetAt }, { ttl: Math.ceil((info.resetAt - now) / 1000) });
  return { allowed: true, remaining: maxRequests - info.count - 1, resetAt: info.resetAt };
}

export default withRateLimit;
