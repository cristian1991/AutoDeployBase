/**
 * Plugin Registry
 * 
 * Utilities for loading and managing plugin configurations at runtime.
 * This reads from the plugins/.config/ directory which is populated
 * during project generation.
 */

import fs from 'fs';
import path from 'path';

export interface AdminMenu {
  id: string;
  pluginName: string;
  label: string;
  href: string;
  icon?: string;
  order?: number;
  children?: { id: string; label: string; href: string }[];
}

export interface PluginSettings {
  pluginName: string;
  title: string;
  description?: string;
  schema: SettingsField[];
}

export interface SettingsField {
  key: string;
  type: 'string' | 'text' | 'number' | 'boolean' | 'select' | 'multiselect' | 'email' | 'color' | 'image';
  label: string;
  description?: string;
  required?: boolean;
  default?: any;
  options?: { value: string; label: string }[];
  placeholder?: string;
  validation?: {
    pattern?: string;
    message?: string;
    min?: number;
    max?: number;
  };
}

const CONFIG_DIR = path.join(process.cwd(), 'plugins', '.config');

/**
 * Load all registered admin menus from plugins
 */
export function loadAdminMenus(): AdminMenu[] {
  const menusFile = path.join(CONFIG_DIR, 'admin-menus.json');

  if (!fs.existsSync(menusFile)) {
    return getDefaultMenus();
  }

  try {
    const content = JSON.parse(fs.readFileSync(menusFile, 'utf-8'));
    const menus = content.menus || [];

    // Sort by order
    return menus.sort((a: AdminMenu, b: AdminMenu) => (a.order ?? 999) - (b.order ?? 999));
  } catch (error) {
    console.error('Failed to load admin menus:', error);
    return getDefaultMenus();
  }
}

/**
 * Load all registered plugin settings schemas
 */
export function loadPluginSettings(): PluginSettings[] {
  const settingsFile = path.join(CONFIG_DIR, 'settings.json');

  if (!fs.existsSync(settingsFile)) {
    return [];
  }

  try {
    const content = JSON.parse(fs.readFileSync(settingsFile, 'utf-8'));
    const plugins = content.plugins || {};

    return Object.entries(plugins).map(([pluginName, config]: [string, any]) => ({
      pluginName,
      title: config.title || `${pluginName} Settings`,
      description: config.description,
      schema: config.schema || []
    }));
  } catch (error) {
    console.error('Failed to load plugin settings:', error);
    return [];
  }
}

/**
 * Load CSS variables from plugins
 */
export function loadPluginCSS(): Record<string, string> {
  const cssFile = path.join(CONFIG_DIR, 'css.json');

  if (!fs.existsSync(cssFile)) {
    return {};
  }

  try {
    const content = JSON.parse(fs.readFileSync(cssFile, 'utf-8'));
    const plugins = content.plugins || {};
    const allVars: Record<string, string> = {};

    for (const [, pluginConfig] of Object.entries(plugins)) {
      const vars = (pluginConfig as any).variables || {};
      Object.assign(allVars, vars);
    }

    return allVars;
  } catch (error) {
    console.error('Failed to load plugin CSS:', error);
    return {};
  }
}

/**
 * Get list of installed plugins
 */
export function getInstalledPlugins(): { name: string; version: string; installedAt: string }[] {
  const installedFile = path.join(process.cwd(), 'plugins', 'installed.json');

  if (!fs.existsSync(installedFile)) {
    return [];
  }

  try {
    const content = JSON.parse(fs.readFileSync(installedFile, 'utf-8'));
    return content.plugins || [];
  } catch (error) {
    console.error('Failed to load installed plugins:', error);
    return [];
  }
}

/**
 * Default menus when no config file exists
 */
function getDefaultMenus(): AdminMenu[] {
  return [
    { id: 'dashboard', pluginName: 'admin-dashboard', label: 'Dashboard', icon: 'LayoutDashboard', href: '/admin', order: 0 },
    { id: 'users', pluginName: 'admin-dashboard', label: 'Users', icon: 'Users', href: '/admin/users', order: 10 },
    { id: 'plugins', pluginName: 'admin-dashboard', label: 'Plugins', icon: 'Puzzle', href: '/admin/plugins', order: 80 },
    { id: 'settings', pluginName: 'admin-dashboard', label: 'Settings', icon: 'Settings', href: '/admin/settings', order: 100 }
  ];
}
