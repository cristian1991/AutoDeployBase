import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import fs from 'fs';
import path from 'path';

/**
 * GET /api/admin/settings
 * Get all settings and their schemas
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

    // Load settings schemas from plugins config
    const settingsGroups = await loadSettingsSchemas();

    // Load current settings values from database
    const settingsRecords = await prisma.pluginSettings.findMany();

    // Organize settings by plugin
    const settings: Record<string, Record<string, any>> = {};

    for (const record of settingsRecords) {
      if (!settings[record.pluginSlug]) {
        settings[record.pluginSlug] = {};
      }
      settings[record.pluginSlug][record.key] = record.value;
    }

    // Also load website settings
    const websiteSettings = await prisma.websiteSettings.findMany();
    settings['website'] = {};
    for (const ws of websiteSettings) {
      settings['website'][ws.key] = ws.value;
    }

    return NextResponse.json({
      settings,
      groups: settingsGroups
    });
  } catch (error: any) {
    console.error('Failed to fetch settings:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/settings
 * Update settings
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession();

    if (!session?.user || !['ADMIN', 'SUPER_ADMIN'].includes(session.user.role)) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { settings } = body;

    if (!settings || typeof settings !== 'object') {
      return NextResponse.json(
        { error: 'Invalid settings data' },
        { status: 400 }
      );
    }

    // Update settings in database
    const operations = [];

    for (const [pluginSlug, pluginSettings] of Object.entries(settings)) {
      if (typeof pluginSettings !== 'object') continue;

      for (const [key, value] of Object.entries(pluginSettings as Record<string, any>)) {
        if (pluginSlug === 'website') {
          // Website settings
          operations.push(
            prisma.websiteSettings.upsert({
              where: { key },
              update: { value },
              create: { key, value }
            })
          );
        } else {
          // Plugin settings
          operations.push(
            prisma.pluginSettings.upsert({
              where: {
                pluginSlug_key: { pluginSlug, key }
              },
              update: { value },
              create: { pluginSlug, key, value }
            })
          );
        }
      }
    }

    await prisma.$transaction(operations);

    return NextResponse.json({
      success: true,
      message: 'Settings updated successfully'
    });
  } catch (error: any) {
    console.error('Failed to update settings:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * Load settings schemas from plugins/.config/settings.json
 */
async function loadSettingsSchemas() {
  const groups: any[] = [];

  try {
    const configPath = path.join(process.cwd(), 'plugins', '.config', 'settings.json');

    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

      if (config.plugins) {
        for (const [pluginSlug, pluginConfig] of Object.entries(config.plugins as Record<string, any>)) {
          groups.push({
            pluginName: pluginSlug,
            title: pluginConfig.title || `${pluginSlug} Settings`,
            description: pluginConfig.description || '',
            schema: pluginConfig.schema || []
          });
        }
      }
    }

    // Add default admin settings if not present
    if (!groups.find(g => g.pluginName === 'admin-dashboard')) {
      groups.unshift({
        pluginName: 'admin-dashboard',
        title: 'Admin Dashboard Settings',
        description: 'Configure the admin panel',
        schema: [
          { key: 'siteName', type: 'string', label: 'Site Name', description: 'Name shown in admin header', default: 'My Application' },
          { key: 'adminEmail', type: 'email', label: 'Admin Email', description: 'Primary admin contact email', required: true },
          { key: 'theme', type: 'select', label: 'Admin Theme', options: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }], default: 'system' }
        ]
      });
    }

  } catch (error) {
    console.error('Failed to load settings schemas:', error);
  }

  return groups;
}
