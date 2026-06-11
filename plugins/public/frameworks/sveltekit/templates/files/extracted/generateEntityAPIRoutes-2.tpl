import { json, error } from '@sveltejs/kit';
import { prisma } from '$lib/server/prisma';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
  try {
    const item = await prisma.${nameLower}.findUnique({
      where: { id: params.id },
    });

    if (!item) {
      throw error(404, '${name} not found');
    }

    return json(item);
  } catch (err: any) {
    if (err.status) throw err;
    console.error('Error fetching ${nameLower}:', err);
    return json({ error: 'Failed to fetch ${nameLower}' }, { status: 500 });
  }
};

export const PUT: RequestHandler = async ({ params, request }) => {
  try {
    const body = await request.json();
    const item = await prisma.${nameLower}.update({
      where: { id: params.id },
      data: body,
    });
    return json(item);
  } catch (err) {
    console.error('Error updating ${nameLower}:', err);
    return json({ error: 'Failed to update ${nameLower}' }, { status: 500 });
  }
};

export const DELETE: RequestHandler = async ({ params }) => {
  try {
    await prisma.${nameLower}.delete({
      where: { id: params.id },
    });
    return json({ success: true });
  } catch (err) {
    console.error('Error deleting ${nameLower}:', err);
    return json({ error: 'Failed to delete ${nameLower}' }, { status: 500 });
  }
};
