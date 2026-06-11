// @ts-nocheck
import type { APIRoute } from 'astro';
import { getPluginRegistry } from '@/lib/admin/plugin-registry';

export const GET: APIRoute = async () => {
  return new Response(JSON.stringify(getPluginRegistry()), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
