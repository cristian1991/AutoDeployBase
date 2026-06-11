// @ts-nocheck
import type { APIRoute } from 'astro';
import { prisma } from '@/lib/prisma';

export const GET: APIRoute = async () => {
  const settings = await prisma.setting.findMany({ orderBy: { key: 'asc' } });
  return new Response(JSON.stringify(settings), { status: 200, headers: { 'Content-Type': 'application/json' } });
};

export const PATCH: APIRoute = async ({ request }) => {
  const body = await request.json();
  return new Response(JSON.stringify({ success: true, settings: body }), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
