import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import fs from 'fs';
import path from 'path';

/**
 * GET /api/admin/plugins/[slug]
 * Get details for a specific plugin
 */
export async function GET(request: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const session = await getServerSession();

    if (!session?.user || !['ADMIN', 'SUPER_ADMIN'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Try database first
    let plugin = await prisma.installedPlugin.findUnique({
      where: { slug: params.slug }
    });

    // Fall back to installed.json
    if (!plugin) {
      const installedJsonPath = path.join(process.cwd(), 'plugins', 'installed.json');

      if (fs.existsSync(installedJsonPath)) {
        try {
          const content = JSON.parse(fs.readFileSync(installedJsonPath, 'utf-8'));
          const filePlugin = content.plugins?.[params.slug];

          if (filePlugin) {
            plugin = {
              slug: params.slug,
              name: filePlugin.displayName || params.slug,
              version: filePlugin.version || '1.0.0',
              isEnabled: filePlugin.isEnabled ?? true,
              installedAt: filePlugin.installedAt ? new Date(filePlugin.installedAt) : new Date(),
              settings: filePlugin.config || {}
            } as any;
          }
        } catch (error) {
          console.error('Failed to read installed.json:', error);
        }
      }
    }

    if (!plugin) {
      return NextResponse.json({ error: 'Plugin not found' }, { status: 404 });
    }

    // Load plugin settings schema
    const settingsSchema = await loadPluginSettingsSchema(params.slug);

    return NextResponse.json({
      plugin: {
        slug: plugin.slug,
        name: plugin.name,
        version: plugin.version,
        isEnabled: plugin.isEnabled,
        installedAt: plugin.installedAt,
        settings: plugin.settings || {}
      },
      settingsSchema
    });
  } catch (error: any) {
    console.error('Failed to fetch plugin:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/plugins/[slug]
 * Update plugin settings or enabled state
 */
export async function PATCH(request: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const session = await getServerSession();

    if (!session?.user || !['ADMIN', 'SUPER_ADMIN'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { isEnabled, settings } = body;

    // Update in database
    const plugin = await prisma.installedPlugin.upsert({
      where: { slug: params.slug },
      update: {
        ...(typeof isEnabled === 'boolean' && { isEnabled }),
        ...(settings && { settings })
      },
      create: {
        slug: params.slug,
        name: params.slug,
        version: '1.0.0',
        isEnabled: isEnabled ?? true,
        settings: settings || {}
      }
    });

    // Also update installed.json if it exists
    const installedJsonPath = path.join(process.cwd(), 'plugins', 'installed.json');

    if (fs.existsSync(installedJsonPath)) {
      try {
        const content = JSON.parse(fs.readFileSync(installedJsonPath, 'utf-8'));

        if (!content.plugins) {
          content.plugins = {};
        }

        if (!content.plugins[params.slug]) {
          content.plugins[params.slug] = {};
        }

        if (typeof isEnabled === 'boolean') {
          content.plugins[params.slug].isEnabled = isEnabled;
        }

        if (settings) {
          content.plugins[params.slug].config = settings;
        }

        fs.writeFileSync(installedJsonPath, JSON.stringify(content, null, 2));
      } catch (error) {
        console.error('Failed to update installed.json:', error);
      }
    }

    return NextResponse.json({
      success: true,
      plugin: {
        slug: plugin.slug,
        name: plugin.name,
        isEnabled: plugin.isEnabled,
        settings: plugin.settings
      }
    });
  } catch (error: any) {
    console.error('Failed to update plugin:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * Load settings schema for a plugin
 */
async function loadPluginSettingsSchema(slug: string) {
  try {
    const settingsPath = path.join(process.cwd(), 'plugins', '.config', 'settings.json');

    if (fs.existsSync(settingsPath)) {
      const content = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      return content.plugins?.[slug] || null;
    }
  } catch (error) {
    console.error('Failed to load settings schema:', error);
  }

  return null;
}
