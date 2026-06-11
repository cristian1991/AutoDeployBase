import { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';

export interface AuthUser {
  id: string;
  email: string;
  role: string;
}

declare module 'hono' {
  interface ContextVariableMap {
    user: AuthUser;
  }
}

export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new HTTPException(401, { message: 'Missing or invalid authorization header' });
  }

  const token = authHeader.slice(7);

  try {
    // TODO: Verify JWT token
    // const payload = await verifyToken(token, c.env.JWT_SECRET);
    // c.set('user', payload as AuthUser);

    // Placeholder - replace with actual JWT verification
    const user: AuthUser = {
      id: 'user-id',
      email: 'user@example.com',
      role: 'user',
    };
    c.set('user', user);

    await next();
  } catch (error) {
    throw new HTTPException(401, { message: 'Invalid token' });
  }
}

export function requireRole(...roles: string[]) {
  return async (c: Context, next: Next) => {
    const user = c.get('user');

    if (!user) {
      throw new HTTPException(401, { message: 'Authentication required' });
    }

    if (!roles.includes(user.role)) {
      throw new HTTPException(403, { message: 'Insufficient permissions' });
    }

    await next();
  };
}
