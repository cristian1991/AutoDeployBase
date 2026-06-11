import { json } from '@sveltejs/kit';
import { prisma } from '$lib/server/prisma';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
  try {
    const items = await prisma.${nameLower}.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return json(items);
  } catch (error) {
    console.error('Error fetching ${plural}:', error);
    return json({ error: 'Failed to fetch ${plural}' }, { status: 500 });
  }
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const item = await prisma.${nameLower}.create({
      data: body,
    });
    return json(item, { status: 201 });
  } catch (error) {
    console.error('Error creating ${nameLower}:', error);
    return json({ error: 'Failed to create ${nameLower}' }, { status: 500 });
  }
};
