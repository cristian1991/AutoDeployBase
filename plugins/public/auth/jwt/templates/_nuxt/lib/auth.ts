import { prisma } from '~/server/utils/prisma';
import { verifyAccessToken } from './auth/tokens';
import { getCookie } from 'h3';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
}

export async function getServerSessionFromAccessToken(accessToken?: string): Promise<AuthUser | null> {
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

export async function getServerSession(event: any): Promise<AuthUser | null> {
  const accessToken = getCookie(event, 'access_token');
  return getServerSessionFromAccessToken(accessToken);
}

export async function requireAuth(event: any): Promise<AuthUser> {
  const session = await getServerSession(event);

  if (!session) {
    throw new Error('Unauthorized');
  }

  return session;
}
