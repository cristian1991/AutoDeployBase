/**
 * Plugin Loader
 *
 * Discovers and loads plugins from multiple sources:
 * 1. Public plugins: Local filesystem (plugins/public/)
 * 2. Premium plugins: Registry metadata + downloaded cache (~/.autodeploybase/plugins/)
 * 3. Cloud plugins: API-only, no local code
 *
 * SECURITY PRINCIPLES:
 * 1. Premium plugin CODE is never in the open-source repo
 * 2. Premium registry provides metadata only (name, description, features)
 * 3. Actual premium code is downloaded after license validation
 * 4. Entitlements gate what's fetched, not runtime behavior
 * 5. No license checks in generated code - only at generation time
 * 6. One-way dependencies enforced (public → premium forbidden)
 *
 * Plugin Tiers:
 * - public: MIT licensed, always available locally
 * - premium: Requires license, downloaded from plugin server
 * - cloud: Requires API connection to AutoDeployBase servers
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { listPremiumCatalogPlugins } from './plugin-catalog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGINS_DIR = path.join(__dirname, '..', 'plugins');

// User cache directory for downloaded premium plugins
const USER_PLUGIN_CACHE = path.join(
  process.env.HOME || process.env.USERPROFILE || '',
  '.autodeploybase',
  'plugins'
);

// Plugin tiers determine availability and licensing
const PLUGIN_TIERS = ['public', 'premium', 'cloud'];

// Categories within each tier
const PLUGIN_CATEGORIES = ['frameworks', 'databases', 'features', 'deployment', 'ui-kits', 'archetypes', 'auth'];

/**
 * Discover plugins based on entitlements
 *
 * Premium plugins are always discovered but marked as `locked: true` when user
 * lacks entitlements. This allows the UI to display them as disabled.
 *
 * SECURITY: Locked plugins expose only name and description, not full internals.
 * The actual plugin code is NOT accessible without valid entitlements.
 *
 * @param {Object} options - Discovery options
 * @param {string[]} options.tiers - Which tiers to scan (default: all)
 * @param {string[]} options.categories - Which categories to scan (default: all)
 * @param {Object} options.entitlements - User's entitlement manifest (affects locked status)
 * @returns {Promise<Array>} Array of plugin manifests (some may be locked)
 */
export async function discoverPlugins(options = {}) {
  const plugins = [];
  const categories = options.categories || PLUGIN_CATEGORIES;
  const entitlements = options.entitlements || null;

  // Determine which tiers this user has FULL access to
  let unlockedTiers = ['public'];

  if (entitlements) {
    if (entitlements.tier === 'enterprise' ||
        (entitlements.plugins && entitlements.plugins.length > 0) ||
        entitlements.plugins === '*') {
      unlockedTiers.push('premium');
    }
    if (entitlements.cloud &&
        (entitlements.cloud.previews > 0 || entitlements.cloud.previews === -1)) {
      unlockedTiers.push('cloud');
    }
  }

  const tiers = options.tiers || ['core', 'public', 'premium'];

  // 0. Discover CORE plugins (always included, no entitlement needed)
  if (tiers.includes('core')) {
    const corePath = path.join(PLUGINS_DIR, 'core');
    if (fs.existsSync(corePath)) {
      // Core plugins are directly in plugins/core/[plugin-name]/
      const items = fs.readdirSync(corePath, { withFileTypes: true });
      for (const item of items) {
        if (item.isDirectory()) {
          const manifestPath = path.join(corePath, item.name, 'manifest.json');
          if (fs.existsSync(manifestPath)) {
            try {
              const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
              plugins.push({
                ...manifest,
                tier: 'core',
                category: manifest.category || 'core',
                path: path.join(corePath, item.name),
                locked: false // Core plugins are always unlocked
              });
            } catch (error) {
              console.warn(`Failed to load core plugin ${item.name}:`, error.message);
            }
          }
        }
      }
    }
  }

  // 1. Discover PUBLIC plugins from local filesystem
  if (tiers.includes('public')) {
    const publicPath = path.join(PLUGINS_DIR, 'public');
    if (fs.existsSync(publicPath)) {
      for (const category of categories) {
        const categoryPath = path.join(publicPath, category);
        if (fs.existsSync(categoryPath)) {
          const foundPlugins = scanForPlugins(categoryPath, 'public', category, entitlements, 0, unlockedTiers);
          plugins.push(...foundPlugins);
        }
      }
    }
  }

  // 2. Discover PREMIUM plugins from registry (metadata only) + user cache
  if (tiers.includes('premium')) {
    const premiumPlugins = discoverPremiumPlugins(entitlements, unlockedTiers);
    plugins.push(...premiumPlugins);
  }

  return plugins;
}

/**
 * Discover premium plugins from registry and user cache
 *
 * Premium plugins work differently than public plugins:
 * - Registry provides metadata (name, description, features) - always visible
 * - Actual code is in user cache (~/.autodeploybase/plugins/) - only after download
 * - Locked status depends on entitlements
 *
 * @param {Object} entitlements - User entitlements
 * @param {string[]} unlockedTiers - Tiers user has access to
 * @returns {Array} Premium plugin manifests
 */
function discoverPremiumPlugins(entitlements, unlockedTiers) {
  const plugins = [];

  // Check if user has premium access
  const hasPremiumAccess = unlockedTiers.includes('premium');

  for (const pluginMeta of listPremiumCatalogPlugins()) {
    const pluginName = pluginMeta.slug;
    // Check if user has specific plugin entitlement
    const hasSpecificAccess = hasPremiumAccess && (
      entitlements?.plugins === '*' ||
      entitlements?.plugins?.includes(pluginName)
    );

    // Check if plugin is downloaded to user cache
    const cachedPath = path.join(USER_PLUGIN_CACHE, pluginName);
    const isCached = fs.existsSync(path.join(cachedPath, 'manifest.json'));

    if (hasSpecificAccess && isCached) {
      // User has access AND plugin is downloaded - full access
      try {
        const cachedManifest = JSON.parse(
          fs.readFileSync(path.join(cachedPath, 'manifest.json'), 'utf-8')
        );
        plugins.push({
          ...cachedManifest,
          tier: 'premium',
          category: pluginMeta.category || 'features',
          type: pluginMeta.type || 'features',
          path: cachedPath,
          locked: false
        });
      } catch (error) {
        console.warn(`Failed to load cached plugin ${pluginName}:`, error.message);
      }
    } else {
      // Either no access OR not downloaded - show as locked
      plugins.push({
        name: pluginName,
        displayName: pluginMeta.name || pluginName,
        description: pluginMeta.description || '',
        version: pluginMeta.version,
        tier: 'premium',
        type: pluginMeta.type || 'features',
        category: pluginMeta.category || 'features',
        features: pluginMeta.features || [],
        icon: pluginMeta.icon,
        locked: true,
        // Provide helpful info about why it's locked
        lockReason: !hasPremiumAccess
          ? 'Requires premium license'
          : !isCached
            ? 'Plugin not downloaded. Run: autodeploybase plugins sync'
            : 'Unknown'
        // No path, no internals exposed
      });
    }
  }

  return plugins;
}

/**
 * Recursively scan a directory for plugin manifests
 * @param {string} dir - Directory to scan
 * @param {string} tier - Plugin tier
 * @param {string} category - Plugin category
 * @param {Object} entitlements - User entitlements
 * @param {number} depth - Current recursion depth (max 2)
 * @param {string[]} unlockedTiers - Tiers the user has access to
 * @returns {Array} Found plugins
 */
function scanForPlugins(dir, tier, category, entitlements, depth = 0, unlockedTiers = ['public']) {
  const plugins = [];
  const MAX_DEPTH = 2;

  if (!fs.existsSync(dir) || depth > MAX_DEPTH) {
    return plugins;
  }

  const items = fs.readdirSync(dir, { withFileTypes: true });

  for (const item of items) {
    if (item.isDirectory()) {
      const itemPath = path.join(dir, item.name);
      const manifestPath = path.join(itemPath, 'manifest.json');

      if (fs.existsSync(manifestPath)) {
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

          // Check if this tier is locked for the user
          const tierIsLocked = !unlockedTiers.includes(tier);

          // For premium plugins, also check specific plugin entitlement
          if (tier === 'premium') {
            const hasSpecificAccess = entitlements?.plugins === '*' ||
                                      entitlements?.plugins?.includes(manifest.name);

            if (tierIsLocked || !hasSpecificAccess) {
              // User can see plugin exists but not its internals
              // Expose only safe metadata for UI display
              plugins.push({
                name: manifest.name,
                displayName: manifest.displayName || manifest.name,
                description: manifest.description || '',
                tier,
                type: manifest.type || category,
                category,
                locked: true
                // No path, no schema, no capabilities exposed
              });
              continue;
            }
          }

          plugins.push({
            ...manifest,
            tier,
            category,
            path: itemPath,
            locked: false
          });
        } catch (error) {
          console.warn(`Failed to load plugin manifest: ${manifestPath}`, error.message);
        }
      } else {
        // No manifest here, recurse into subdirectory
        plugins.push(...scanForPlugins(itemPath, tier, category, entitlements, depth + 1, unlockedTiers));
      }
    }
  }

  return plugins;
}

/**
 * Discover only public (MIT licensed) plugins
 * @returns {Promise<Array>} Array of public plugin manifests
 */
export async function discoverPublicPlugins() {
  return discoverPlugins({ tiers: ['public'] });
}

/**
 * Load a specific plugin by name
 * @param {string} name - Plugin name (e.g., 'framework-react')
 * @returns {Promise<Object>} Plugin module with manifest and generator
 */
export async function loadPlugin(name) {
  const plugins = await discoverPlugins();
  const plugin = plugins.find(p => p.name === name);

  if (!plugin) {
    throw new Error(`Plugin not found: ${name}`);
  }

  const generatorPath = path.join(plugin.path, plugin.generator || 'generator.js');

  if (fs.existsSync(generatorPath)) {
    const module = await import(generatorPath);
    return {
      manifest: plugin,
      generator: module.default || module
    };
  }

  return { manifest: plugin };
}

/**
 * Get plugins by type
 * @param {string} type - Plugin type (e.g., 'framework', 'database')
 * @returns {Promise<Array>} Array of plugins of the specified type
 */
export async function getPluginsByType(type) {
  const plugins = await discoverPlugins();
  return plugins.filter(p => p.type === type);
}

/**
 * Get plugins by tier
 * @param {string} tier - Plugin tier ('public', 'premium', 'cloud')
 * @returns {Promise<Array>} Array of plugins in the specified tier
 */
export async function getPluginsByTier(tier) {
  return discoverPlugins({ tiers: [tier] });
}

/**
 * Validate plugin dependencies follow one-way rule
 *
 * SECURITY: Public plugins cannot depend on premium plugins.
 * This prevents public code from "expecting" premium features.
 *
 * @param {Object} plugin - Plugin manifest
 * @param {Object} entitlements - User entitlements
 * @returns {Object} Validation result with isValid and errors
 */
export async function validatePluginDependencies(plugin, _entitlements) {
  const errors = [];

  // Plugin dependencies are stored in 'pluginDependencies' field (array of plugin names)
  // The 'dependencies' field contains npm package dependencies (object), not plugin dependencies
  const pluginDeps = plugin.pluginDependencies || [];

  if (!pluginDeps || pluginDeps.length === 0) {
    return { isValid: true, errors: [] };
  }

  // Get all available plugins for dependency resolution
  const allPlugins = await discoverPlugins({
    tiers: ['core', 'public', 'premium', 'cloud'],
    entitlements: { tier: 'enterprise', plugins: '*', cloud: { previews: -1 } }
  });

  const pluginMap = new Map(allPlugins.map(p => [p.name, p]));

  for (const depName of pluginDeps) {
    const dep = pluginMap.get(depName);

    if (!dep) {
      errors.push(`Plugin dependency not found: ${depName}`);
      continue;
    }

    // ONE-WAY RULE: public → premium is forbidden
    if (plugin.tier === 'public' && (dep.tier === 'premium' || dep.tier === 'cloud')) {
      errors.push(
        `FORBIDDEN: Public plugin '${plugin.name}' cannot depend on ` +
        `${dep.tier} plugin '${depName}'. Public artifacts must be self-contained.`
      );
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Resolve plugins for generation (with entitlement checks)
 *
 * SECURITY: This is ONLY place where entitlements gate plugin access.
 * Generated code contains NO license checks.
 *
 * @param {string[]} requestedPlugins - Plugin names to resolve
 * @param {Object} entitlements - User entitlements
 * @param {Object} options - Resolution options
 * @param {boolean} options.allowAutoDownload - Whether to auto-download premium (default: false)
 * @returns {Promise<Object>} Resolution result
 */
export async function resolvePluginsForGeneration(requestedPlugins, entitlements, options = {}) {
  const resolved = [];
  const denied = [];
  const errors = [];

  // SECURITY: Auto-download of premium plugins is disabled by default
  // User must explicitly validate license before premium plugins are available
  const allowAutoDownload = options.allowAutoDownload === true;

  // entitlements can be either the EntitlementManager instance or a plain data object
  // Extract data for discoverPlugins, which expects { tier, plugins, cloud, ... }
  const entitlementData = typeof entitlements.getEntitlements === 'function'
    ? entitlements.getEntitlements()
    : entitlements;

  // Helper to check plugin ownership - handles both manager and data
  const hasPlugin = (pluginName) => {
    if (typeof entitlements.hasPlugin === 'function') {
      return entitlements.hasPlugin(pluginName);
    }
    // Fallback for plain data objects
    return entitlementData.plugins === '*' || 
           (Array.isArray(entitlementData.plugins) && entitlementData.plugins.includes(pluginName)) ||
           (Array.isArray(entitlementData.purchasedPlugins) && entitlementData.purchasedPlugins.includes(pluginName));
  };

  const hasCommunityPlugin = (pluginName) => {
    if (typeof entitlements.hasCommunityPlugin === 'function') {
      return entitlements.hasCommunityPlugin(pluginName);
    }
    return entitlementData.communityPlugins?.owned?.includes(pluginName) || false;
  };

  const availablePlugins = await discoverPlugins({ entitlements: entitlementData });
  const pluginMap = new Map(availablePlugins.map(p => [p.name, p]));
  
  for (const name of requestedPlugins) {
    const plugin = pluginMap.get(name);

    if (!plugin) {
      // Plugin not found - might be premium or community that user can't see
      denied.push({
        name,
        reason: 'Plugin not found or not entitled'
      });
      continue;
    }

    // Check if plugin is locked
    if (plugin.locked) {
      // User can see it exists but doesn't have access
      // Check entitlements for specific plugin ownership
      const isPurchased = plugin.tier === 'premium' 
        ? hasPlugin(name)
        : plugin.tier === 'community'
          ? hasCommunityPlugin(name)
          : false;

      if (!isPurchased) {
        denied.push({
          name,
          reason: plugin.tier === 'community'
            ? 'Community plugin requires purchase. Please purchase to use in your project.'
            : 'Premium plugin requires license. Run "autodeploybase plugins sync" to download entitled plugins.'
        });
        continue;
      }
    }

    // Validate dependencies
    const depValidation = await validatePluginDependencies(plugin, entitlements);
    if (!depValidation.isValid) {
      errors.push(...depValidation.errors);
      continue;
    }

    // SECURITY: Premium plugins require explicit cache presence (no auto-download)
    if (plugin.tier === 'premium' && !allowAutoDownload) {
      const isCached = await isPluginCached(name);
      if (!isCached) {
        denied.push({
          name,
          reason: 'Premium plugin not cached. Run \'autodeploybase plugins sync\' to download entitled plugins.'
        });
        continue;
      }
    }

    // For community plugins, check if they require premium dependencies
    // NEW: Enforce that community plugins can only depend on public plugins
    // unless explicitly allowed (verified developers only)
    if (plugin.tier === 'community') {
      const depValidation = await validateCommunityPluginDependencies(plugin, entitlements);
      if (!depValidation.isValid) {
        errors.push(...depValidation.errors);
        continue;
      }
    }

    resolved.push(plugin);
  }

  return {
    resolved,
    denied,
    errors,
    success: denied.length === 0 && errors.length === 0
  };
}

/**
 * Validate community plugin dependencies
 *
 * Community plugins should primarily depend on public plugins.
 * Premium dependencies may be allowed for verified developers.
 *
 * @param {Object} plugin - Plugin manifest
 * @param {Object} entitlements - User entitlements
 * @returns {Promise<Object>} Validation result
 */
async function validateCommunityPluginDependencies(plugin, entitlements) {
  const errors = [];

  // Plugin dependencies are stored in 'pluginDependencies' field (array of plugin names)
  const pluginDeps = plugin.pluginDependencies || [];

  if (!pluginDeps || pluginDeps.length === 0) {
    return { isValid: true, errors: [] };
  }

  // Helper to check plugin ownership - handles both manager and data
  const hasPlugin = (pluginName) => {
    if (typeof entitlements.hasPlugin === 'function') {
      return entitlements.hasPlugin(pluginName);
    }
    // Fallback for plain data objects
    return entitlements.plugins === '*' || 
           (Array.isArray(entitlements.plugins) && entitlements.plugins.includes(pluginName)) ||
           (Array.isArray(entitlements.purchasedPlugins) && entitlements.purchasedPlugins.includes(pluginName));
  };

  const allPlugins = await discoverPlugins();
  const pluginMap = new Map(allPlugins.map(p => [p.name, p]));

  for (const depName of pluginDeps) {
    const dep = pluginMap.get(depName);

    if (!dep) {
      errors.push(`Plugin dependency not found: ${depName}`);
      continue;
    }

    // Community plugins can depend on:
    // 1. Public plugins (always allowed)
    // 2. Other community plugins (if purchased)
    // 3. Premium plugins (only if user has them - for verified developers)
    // TODO: Add developer verification status to plugin manifest

    if (dep.tier === 'premium' && !hasPlugin(depName)) {
      errors.push(
        `Community plugin '${plugin.name}' cannot depend on premium plugin '${depName}' that you don't own.`
      );
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Check if a plugin is cached locally
 * @param {string} name - Plugin name
 * @returns {Promise<boolean>}
 */
async function isPluginCached(name) {
  const cacheDir = path.join(
    process.env.HOME || process.env.USERPROFILE,
    '.autodeploybase',
    'plugins',
    name
  );
  return fs.existsSync(cacheDir);
}

/**
 * Discover community plugins from marketplace
 *
 * Community plugins are third-party plugins hosted in plugins/community/ directory.
 * They can be free or paid (pricing set by plugin author).
 *
 * @param {Object} options - Discovery options
 * @param {string[]} options.categories - Which categories to scan (default: all)
 * @returns {Promise<Array>} Array of community plugin manifests
 */
export async function discoverCommunityPlugins(options = {}) {
  const plugins = [];
  const categories = options.categories || ['features', 'auth', 'integrations'];

  // Check community plugins directory
  const communityPath = path.join(PLUGINS_DIR, 'community');
  if (!fs.existsSync(communityPath)) {
    return [];
  }

  // Scan each category in community directory
  for (const category of categories) {
    const categoryPath = path.join(communityPath, category);
    if (fs.existsSync(categoryPath)) {
      const foundPlugins = scanForCommunityPlugins(categoryPath, category);
      plugins.push(...foundPlugins);
    }
  }

  return plugins;
}

/**
 * Scan a directory for community plugin manifests
 * @param {string} dir - Directory to scan
 * @param {string} category - Plugin category
 * @returns {Array} Found community plugins
 */
function scanForCommunityPlugins(dir, category) {
  const plugins = [];
  if (!fs.existsSync(dir)) {
    return plugins;
  }

  const items = fs.readdirSync(dir, { withFileTypes: true });

  for (const item of items) {
    if (item.isDirectory()) {
      const itemPath = path.join(dir, item.name);
      const manifestPath = path.join(itemPath, 'manifest.json');

      if (fs.existsSync(manifestPath)) {
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

          plugins.push({
            ...manifest,
            tier: 'community',
            type: manifest.type || category,
            category,
            path: itemPath,
            locked: false,
            purchased: false, // Will be set by entitlements
            // Community plugin-specific fields
            author: manifest.author || { name: 'Community' },
            pricing: manifest.pricing || null,
            stats: manifest.stats || { downloads: 0, rating: 0, reviews: 0 }
          });
        } catch (error) {
          console.warn(`Failed to load community plugin manifest: ${manifestPath}`, error.message);
        }
      } else {
        // Recurse into subdirectory
        plugins.push(...scanForCommunityPlugins(itemPath, category));
      }
    }
  }

  return plugins;
}

export default {
  discoverPlugins,
  discoverPublicPlugins,
  discoverCommunityPlugins,
  loadPlugin,
  getPluginsByType,
  getPluginsByTier,
  validatePluginDependencies,
  resolvePluginsForGeneration,
  PLUGIN_TIERS,
  PLUGIN_CATEGORIES
};
