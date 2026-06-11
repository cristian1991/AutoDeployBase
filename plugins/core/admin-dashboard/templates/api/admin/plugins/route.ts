import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import fs from 'fs';
import path from 'path';

/**
 * GET /api/admin/plugins
 * List installed plugins
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession();

    if (!session?.user || !['ADMIN', 'SUPER_ADMIN'].includes(session.user.role)) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Get plugins from database
    const dbPlugins = await prisma.installedPlugin.findMany({
      orderBy: { installedAt: 'desc' }
    });

    // Also read from installed.json if it exists
    const installedJsonPath = path.join(process.cwd(), 'plugins', 'installed.json');
    let filePlugins: any[] = [];

    if (fs.existsSync(installedJsonPath)) {
      try {
        const content = JSON.parse(fs.readFileSync(installedJsonPath, 'utf-8'));
        filePlugins = content.plugins || [];
      } catch (error) {
        console.error('Failed to read installed.json:', error);
      }
    }

    // Merge sources, preferring database
    const pluginMap = new Map<string, any>();

    for (const fp of filePlugins) {
      pluginMap.set(fp.name || fp.slug, {
        slug: fp.name || fp.slug,
        name: fp.displayName || fp.name || fp.slug,
        version: fp.version || '1.0.0',
        isEnabled: fp.isEnabled ?? true,
        installedAt: fp.installedAt || new Date().toISOString(),
        hasSettings: checkPluginHasSettings(fp.name || fp.slug)
      });
    }

    for (const dbp of dbPlugins) {
      pluginMap.set(dbp.slug, {
        slug: dbp.slug,
        name: dbp.name,
        version: dbp.version,
        isEnabled: dbp.isEnabled,
        installedAt: dbp.installedAt.toISOString(),
        hasSettings: checkPluginHasSettings(dbp.slug)
      });
    }

    const plugins = Array.from(pluginMap.values());

    return NextResponse.json({ plugins });
  } catch (error: any) {
    console.error('Failed to fetch plugins:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * Check if a plugin has settings defined
 */
function checkPluginHasSettings(slug: string): boolean {
  try {
    const settingsPath = path.join(process.cwd(), 'plugins', '.config', 'settings.json');

    if (fs.existsSync(settingsPath)) {
      const content = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      return !!(content.plugins?.[slug]?.schema?.length);
    }
  } catch (error) {
    // Ignore errors
  }

  return false;
}
