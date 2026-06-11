/**
 * Rate Limiting Middleware (Nuxt)
 */

import type { H3Event } from 'h3';
import { setHeader } from 'h3';
import { get, set } from '@/lib/cache/client';

interface RateLimitOptions {
  windowMs?: number;
  maxRequests?: number;
  keyGenerator?: (event: H3Event) => string;
  message?: string;
}

interface RateLimitInfo {
  count: number;
  resetAt: number;
}

export function withRateLimit(options: RateLimitOptions = {}) {
  const { windowMs = 60000, maxRequests = 100, keyGenerator = defaultKeyGenerator, message = 'Too many requests, please try again later.' } = options;

  return function rateLimitMiddleware(handler: (event: H3Event) => Promise<any>) {
    return async function (event: H3Event): Promise<any> {
      const key = `ratelimit:${keyGenerator(event)}`;
      const now = Date.now();
      const info = await get<RateLimitInfo>(key);

      if (!info || info.resetAt < now) {
        await set<RateLimitInfo>(key, { count: 1, resetAt: now + windowMs }, { ttl: Math.ceil(windowMs / 1000) });
      } else if (info.count >= maxRequests) {
        event.node.res.statusCode = 429;
        setHeader(event, 'X-RateLimit-Limit', String(maxRequests));
        setHeader(event, 'X-RateLimit-Remaining', '0');
        setHeader(event, 'X-RateLimit-Reset', String(info.resetAt));
        setHeader(event, 'Retry-After', String(Math.ceil((info.resetAt - now) / 1000)));
        return { error: message };
      } else {
        await set<RateLimitInfo>(key, { count: info.count + 1, resetAt: info.resetAt }, { ttl: Math.ceil((info.resetAt - now) / 1000) });
      }

      const payload = await handler(event);
      const current = await get<RateLimitInfo>(key);
      if (current) {
        setHeader(event, 'X-RateLimit-Limit', String(maxRequests));
        setHeader(event, 'X-RateLimit-Remaining', String(Math.max(0, maxRequests - current.count)));
        setHeader(event, 'X-RateLimit-Reset', String(current.resetAt));
      }
      return payload;
    };
  };
}

function defaultKeyGenerator(event: H3Event): string {
  const forwarded = event.node.req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return 'unknown';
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
