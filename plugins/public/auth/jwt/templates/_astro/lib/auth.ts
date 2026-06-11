// @ts-nocheck
import { parse } from 'cookie';
import { verifyAccessToken } from './auth/tokens';
import { prisma } from '../../../lib/prisma';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
}

export async function getServerSession(request?: Request): Promise<AuthUser | null> {
  const cookieHeader = request?.headers?.get('cookie') || '';
  const cookies = parse(cookieHeader);
  const accessToken = cookies.access_token;

  if (!accessToken) {
    return null;
  }

  try {
    const payload = verifyAccessToken(accessToken);
    if (!payload || !payload.userId) {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, name: true }
    });

    return user;
  } catch {
    return null;
  }
}

export async function requireAuth(request?: Request): Promise<AuthUser> {
  const session = await getServerSession(request);
  if (!session) {
    throw new Error('Unauthorized');
  }
  return session;
}
