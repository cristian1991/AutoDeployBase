import { Context, Next } from 'hono';

export async function requestLogger(c: Context, next: Next) {
  const start = Date.now();
  const requestId = crypto.randomUUID();

  c.header('X-Request-Id', requestId);

  console.log(`[${requestId}] ${c.req.method} ${c.req.path} - Started`);

  await next();

  const duration = Date.now() - start;
  const status = c.res.status;

  console.log(`[${requestId}] ${c.req.method} ${c.req.path} - ${status} (${duration}ms)`);
}
