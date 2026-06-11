import { prisma } from '$lib/server/prisma';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
  const item = await prisma.${nameLower}.findUnique({
    where: { id: params.id },
  });

  if (!item) {
    throw error(404, '${name} not found');
  }

  return { item };
};
