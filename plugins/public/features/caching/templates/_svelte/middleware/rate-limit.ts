// @ts-nocheck
import type { RequestEvent } from '@sveltejs/kit';
import { get, set } from '@/lib/cache/client';

interface RateLimitOptions {
  windowMs?: number;
  maxRequests?: number;
  keyGenerator?: (event: RequestEvent) => string;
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

  return function rateLimitMiddleware(handler: (event: RequestEvent) => Promise<Response>) {
    return async function (event: RequestEvent): Promise<Response> {
      const key = `ratelimit:${keyGenerator(event)}`;
      const now = Date.now();
      const info = await get<RateLimitInfo>(key);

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

      const response = await handler(event);
      const current = await get<RateLimitInfo>(key);
      if (!current) {
        return response;
      }

      const next = new Headers(response.headers);
      next.set('X-RateLimit-Limit', String(maxRequests));
      next.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - current.count)));
      next.set('X-RateLimit-Reset', String(current.resetAt));
      return new Response(response.body, { status: response.status, headers: next });
    };
  };
}

function defaultKeyGenerator(event: RequestEvent): string {
  return event.getClientAddress();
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
