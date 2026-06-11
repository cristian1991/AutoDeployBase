// @ts-nocheck
import type { APIRoute } from 'astro';
import { prisma } from '@/lib/prisma';

export const GET: APIRoute = async ({ params }) => {
  const user = await prisma.user.findUnique({ where: { id: params.id } });
  if (!user) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
  return new Response(JSON.stringify(user), { status: 200, headers: { 'Content-Type': 'application/json' } });
};

export const PATCH: APIRoute = async ({ params, request }) => {
  const body = await request.json();
  const user = await prisma.user.update({ where: { id: params.id }, data: body });
  return new Response(JSON.stringify(user), { status: 200, headers: { 'Content-Type': 'application/json' } });
};

export const DELETE: APIRoute = async ({ params }) => {
  await prisma.user.delete({ where: { id: params.id } });
  return new Response(JSON.stringify({ success: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
