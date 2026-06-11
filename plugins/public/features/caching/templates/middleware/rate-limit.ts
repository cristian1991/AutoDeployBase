/**
 * Rate Limiting Middleware
 *
 * Token bucket rate limiting using the cache.
 */

import { NextRequest, NextResponse } from 'next/server';
import { get, set } from '@/lib/cache/client';

interface RateLimitOptions {
  windowMs?: number; // Time window in milliseconds
  maxRequests?: number; // Max requests per window
  keyGenerator?: (req: NextRequest) => string;
  message?: string;
}

interface RateLimitInfo {
  count: number;
  resetAt: number;
}

/**
 * Create a rate limiting middleware
 */
export function withRateLimit(options: RateLimitOptions = {}) {
  const {
    windowMs = 60000, // 1 minute
    maxRequests = 100,
    keyGenerator = defaultKeyGenerator,
    message = 'Too many requests, please try again later.'
  } = options;

  return function rateLimitMiddleware(handler: (req: NextRequest) => Promise<NextResponse>) {
    return async function (req: NextRequest): Promise<NextResponse> {
      const key = `ratelimit:${keyGenerator(req)}`;

      // Get current rate limit info
      const info = await get<RateLimitInfo>(key);
      const now = Date.now();

      if (!info || info.resetAt < now) {
        // New window
        await set<RateLimitInfo>(
          key,
          { count: 1, resetAt: now + windowMs },
          { ttl: Math.ceil(windowMs / 1000) }
        );
      } else if (info.count >= maxRequests) {
        // Rate limited
        return NextResponse.json(
          { error: message },
          {
            status: 429,
            headers: {
              'X-RateLimit-Limit': maxRequests.toString(),
              'X-RateLimit-Remaining': '0',
              'X-RateLimit-Reset': info.resetAt.toString(),
              'Retry-After': Math.ceil((info.resetAt - now) / 1000).toString()
            }
          }
        );
      } else {
        // Increment counter
        await set<RateLimitInfo>(
          key,
          { count: info.count + 1, resetAt: info.resetAt },
          { ttl: Math.ceil((info.resetAt - now) / 1000) }
        );
      }

      // Call handler
      const response = await handler(req);

      // Add rate limit headers
      const currentInfo = await get<RateLimitInfo>(key);
      if (currentInfo) {
        response.headers.set('X-RateLimit-Limit', maxRequests.toString());
        response.headers.set(
          'X-RateLimit-Remaining',
          Math.max(0, maxRequests - currentInfo.count).toString()
        );
        response.headers.set('X-RateLimit-Reset', currentInfo.resetAt.toString());
      }

      return response;
    };
  };
}

function defaultKeyGenerator(req: NextRequest): string {
  // Use IP address or forwarded header
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0].trim() : 'unknown';
  return ip;
}

/**
 * Simple rate limit check without middleware wrapper
 */
export async function checkRateLimit(
  identifier: string,
  maxRequests = 100,
  windowMs = 60000
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const key = `ratelimit:${identifier}`;
  const now = Date.now();

  const info = await get<RateLimitInfo>(key);

  if (!info || info.resetAt < now) {
    await set<RateLimitInfo>(
      key,
      { count: 1, resetAt: now + windowMs },
      { ttl: Math.ceil(windowMs / 1000) }
    );
    return { allowed: true, remaining: maxRequests - 1, resetAt: now + windowMs };
  }

  if (info.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: info.resetAt };
  }

  await set<RateLimitInfo>(
    key,
    { count: info.count + 1, resetAt: info.resetAt },
    { ttl: Math.ceil((info.resetAt - now) / 1000) }
  );

  return {
    allowed: true,
    remaining: maxRequests - info.count - 1,
    resetAt: info.resetAt
  };
}

export default withRateLimit;
