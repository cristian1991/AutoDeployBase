import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

const API_BASE_URL = process.env.AUTODEPLOYBASE_API_URL || 'https://api.codenexus.cloud/v1';

const FALLBACK_MARKETPLACE_PLUGINS = [
  { slug: 'feature-email', name: 'Email', description: 'Transactional email plugin', tier: 'public', price: null },
  { slug: 'feature-file-storage', name: 'File Storage', description: 'File upload and storage support', tier: 'public', price: null },
  { slug: 'feature-caching', name: 'Caching', description: 'App and API caching utilities', tier: 'public', price: null },
  { slug: 'auth-jwt', name: 'JWT Auth', description: 'JWT auth strategy and helpers', tier: 'public', price: null },
  { slug: 'feature-teams', name: 'Teams', description: 'Team workspaces and membership', tier: 'premium', price: 49 },
  { slug: 'feature-rbac', name: 'RBAC', description: 'Role-based access control', tier: 'premium', price: 79 }
];

function normalizePlugins(rawPlugins: any[], installedSet: Set<string>) {
  return rawPlugins.map((plugin: any) => ({
    slug: plugin.slug || plugin.name,
    name: plugin.displayName || plugin.name || plugin.slug,
    description: plugin.description || '',
    tier: plugin.tier || 'public',
    price: plugin.price ?? null,
    installed: installedSet.has(plugin.slug || plugin.name)
  }));
}

export async function GET(request: NextRequest) {
  let installedSet = new Set<string>();

  try {
    const session = await getServerSession();

    if (!session?.user || !['ADMIN', 'SUPER_ADMIN'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const installed = await prisma.installedPlugin.findMany({
      select: { slug: true }
    });
    installedSet = new Set(installed.map((item) => String(item.slug)));

    const endpoint = `${API_BASE_URL.replace(/\/$/, '')}/plugins`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store'
    });

    if (!response.ok) {
      return NextResponse.json({
        plugins: normalizePlugins(FALLBACK_MARKETPLACE_PLUGINS, installedSet),
        warning: `Marketplace unavailable (status ${response.status}). Showing fallback catalog.`
      });
    }

    const data = await response.json();
    const rawPlugins = Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.plugins)
        ? data.plugins
        : [];

    const plugins = normalizePlugins(rawPlugins, installedSet);

    return NextResponse.json({ plugins });
  } catch (error: any) {
    return NextResponse.json(
      {
        plugins: normalizePlugins(FALLBACK_MARKETPLACE_PLUGINS, installedSet),
        warning: `Marketplace lookup failed: ${error.message}. Showing fallback catalog.`
      },
      { status: 200 }
    );
  }
}
