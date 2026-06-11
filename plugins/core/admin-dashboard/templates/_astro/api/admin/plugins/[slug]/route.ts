// @ts-nocheck
import type { APIRoute } from 'astro';
import { getPluginRegistry } from '@/lib/admin/plugin-registry';

export const GET: APIRoute = async ({ params }) => {
  const plugin = getPluginRegistry().find((entry) => entry.slug === params.slug);
  if (!plugin) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
  return new Response(JSON.stringify(plugin), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
