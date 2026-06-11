import { prisma } from '$lib/server/prisma';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
  const items = await prisma.${nameLower}.findMany({
    orderBy: { createdAt: 'desc' },
  });

  return { items };
};
