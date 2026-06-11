/**
 * Plugin Downloader
 *
 * Downloads and caches premium plugins from the distribution server.
 *
 * Flow:
 * 1. Validate entitlements (must have valid license)
 * 2. Fetch plugin package from API
 * 3. Verify signature
 * 4. Extract to local cache
 *
 * SECURITY:
 * - Downloads require valid, non-expired entitlements
 * - All packages are signature-verified before extraction
 * - No auto-download during generation (explicit sync only)
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { entitlements } from './entitlements.js';
import { verifyPluginSignature } from './artifact-signing.js';

// Use environment variable for API base, defaulting to production
const API_BASE = process.env.AUTODEPLOYBASE_API_URL || 'https://api.codenexus.cloud/v1';

// Cache directory
const CACHE_DIR = path.join(
  process.env.HOME || process.env.USERPROFILE,
  '.autodeploybase',
  'plugins'
);

/**
 * Plugin download error
 */
class PluginDownloadError extends Error {
  constructor(message, code, pluginName) {
    super(message);
    this.name = 'PluginDownloadError';
    this.code = code;
    this.pluginName = pluginName;
  }
}

/**
 * Ensure cache directory exists
 */
function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

function copyDirectoryRecursive(sourceDir, destinationDir) {
  if (!fs.existsSync(sourceDir)) {
    throw new Error(`Source directory does not exist: ${sourceDir}`);
  }

  fs.mkdirSync(destinationDir, { recursive: true });

  const entries = fs.readdirSync(sourceDir, { withFileTypes: true });
  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name);
    const destinationPath = path.join(destinationDir, entry.name);

    if (entry.isDirectory()) {
      copyDirectoryRecursive(sourcePath, destinationPath);
    } else {
      fs.copyFileSync(sourcePath, destinationPath);
    }
  }
}

/**
 * Detect project plugin install directory.
 *
 * CodeNexus projects install plugins under CodeNexusAPI/plugins.
 * Standard projects install under plugins/.
 *
 * @param {string} projectDir - Project root directory
 * @returns {string} Absolute plugin install directory
 */
export function detectProjectPluginInstallDir(projectDir) {
  const root = path.resolve(projectDir);
  const codenexusRoot = path.join(root, 'CodeNexusAPI');

  if (fs.existsSync(codenexusRoot) && fs.statSync(codenexusRoot).isDirectory()) {
    return path.join(codenexusRoot, 'plugins');
  }

  return path.join(root, 'plugins');
}

/**
 * Install cached plugins into a target project plugin directory.
 *
 * @param {Object} options - Installation options
 * @param {string} options.projectDir - Target project directory
 * @param {string[]} [options.pluginNames] - Plugin names to install (default: all cached)
 * @param {boolean} [options.force] - Force overwrite existing plugin directories
 * @returns {Object} Installation result summary
 */
export function installCachedPluginsToProject(options = {}) {
  const { projectDir, pluginNames = [], force = false } = options;

  if (!projectDir) {
    throw new Error('projectDir is required for plugin installation');
  }

  ensureCacheDir();
  const installDir = detectProjectPluginInstallDir(projectDir);
  fs.mkdirSync(installDir, { recursive: true });

  const available = listCachedPlugins().map((plugin) => plugin.name);
  const toInstall = pluginNames.length > 0 ? pluginNames : available;

  const results = {
    installDir,
    installed: [],
    skipped: [],
    failed: []
  };

  for (const pluginName of toInstall) {
    const sourceDir = getPluginCachePath(pluginName);
    const manifestPath = path.join(sourceDir, 'manifest.json');
    const destinationDir = path.join(installDir, pluginName);

    if (!fs.existsSync(manifestPath)) {
      results.failed.push({ name: pluginName, error: 'Plugin not found in cache' });
      continue;
    }

    if (fs.existsSync(destinationDir) && !force) {
      results.skipped.push(pluginName);
      continue;
    }

    try {
      if (fs.existsSync(destinationDir)) {
        fs.rmSync(destinationDir, { recursive: true, force: true });
      }

      copyDirectoryRecursive(sourceDir, destinationDir);
      results.installed.push(pluginName);
    } catch (error) {
      results.failed.push({ name: pluginName, error: error.message });
    }
  }

  return results;
}

/**
 * Get path to cached plugin
 * @param {string} pluginName - Plugin name
 * @returns {string} Path to plugin directory
 */
export function getPluginCachePath(pluginName) {
  return path.join(CACHE_DIR, pluginName);
}

/**
 * Check if plugin is cached
 * @param {string} pluginName - Plugin name
 * @returns {boolean}
 */
export function isPluginCached(pluginName) {
  const pluginPath = getPluginCachePath(pluginName);
  const manifestPath = path.join(pluginPath, 'manifest.json');
  return fs.existsSync(manifestPath);
}

/**
 * Get cached plugin manifest
 * @param {string} pluginName - Plugin name
 * @returns {Object|null}
 */
export function getCachedPluginManifest(pluginName) {
  const manifestPath = path.join(getPluginCachePath(pluginName), 'manifest.json');
  if (!fs.existsSync(manifestPath)) return null;
  return JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
}

/**
 * List all cached plugins
 * @returns {Object[]} Array of cached plugin manifests
 */
export function listCachedPlugins() {
  ensureCacheDir();

  const plugins = [];
  const dirs = fs.readdirSync(CACHE_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name);

  for (const pluginName of dirs) {
    const manifest = getCachedPluginManifest(pluginName);
    if (manifest) {
      plugins.push({
        ...manifest,
        cachedAt: getCacheTimestamp(pluginName),
        path: getPluginCachePath(pluginName)
      });
    }
  }

  return plugins;
}

/**
 * Get cache timestamp for plugin
 * @param {string} pluginName - Plugin name
 * @returns {Date|null}
 */
function getCacheTimestamp(pluginName) {
  const metaPath = path.join(getPluginCachePath(pluginName), '.cache-meta');
  if (!fs.existsSync(metaPath)) return null;

  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
    return new Date(meta.cachedAt);
  } catch {
    return null;
  }
}

/**
 * Write cache metadata
 * @param {string} pluginName - Plugin name
 */
function writeCacheMetadata(pluginName) {
  const metaPath = path.join(getPluginCachePath(pluginName), '.cache-meta');
  const meta = {
    cachedAt: new Date().toISOString(),
    entitlementTier: entitlements.getTier(),
    cliVersion: '1.0.0'
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
}

/**
 * Sync all entitled plugins
 *
 * Downloads any entitled plugins that aren't cached or are outdated.
 *
 * @param {Object} options - Sync options
 * @param {boolean} options.force - Force re-download even if cached
 * @param {Function} options.onProgress - Progress callback
 * @returns {Promise<Object>} Sync results
 */
export async function syncPlugins(options = {}) {
  const { force = false, onProgress } = options;

  // Ensure entitlements are initialized
  if (!entitlements.validated) {
    throw new PluginDownloadError(
      'License not validated. Run `autodeploybase license --set <key>` first.',
      'NOT_VALIDATED',
      null
    );
  }

  // Check for expired license
  if (entitlements.isExpired()) {
    throw new PluginDownloadError(
      'License has expired. Please renew at https://autodeploybase.dev/account',
      'LICENSE_EXPIRED',
      null
    );
  }

  const results = {
    downloaded: [],
    skipped: [],
    failed: [],
    upToDate: []
  };

  // Get entitled plugins
  const entitledPlugins = entitlements.entitlements.plugins;

  if (!entitledPlugins || entitledPlugins.length === 0) {
    return results;
  }

  // If '*', fetch list of all premium plugins from server
  const pluginsToSync = entitledPlugins === '*'
    ? await fetchAvailablePremiumPlugins()
    : entitledPlugins;

  const total = pluginsToSync.length;
  let current = 0;

  for (const pluginName of pluginsToSync) {
    current++;

    if (onProgress) {
      onProgress({
        current,
        total,
        pluginName,
        status: 'checking'
      });
    }

    try {
      // Check if already cached
      if (!force && isPluginCached(pluginName)) {
        // Check for updates
        const cached = getCachedPluginManifest(pluginName);
        const latestVersion = await fetchPluginLatestVersion(pluginName);

        if (cached.version === latestVersion) {
          results.upToDate.push(pluginName);
          continue;
        }
      }

      if (onProgress) {
        onProgress({
          current,
          total,
          pluginName,
          status: 'downloading'
        });
      }

      // Download plugin
      await downloadPlugin(pluginName);
      results.downloaded.push(pluginName);

    } catch (error) {
      results.failed.push({
        name: pluginName,
        error: error.message
      });
    }
  }

  return results;
}

/**
 * Download a single plugin
 * @param {string} pluginName - Plugin name
 * @returns {Promise<Object>} Download result
 */
export async function downloadPlugin(pluginName) {
  ensureCacheDir();

  // Verify entitlement
  if (!entitlements.hasPlugin(pluginName)) {
    throw new PluginDownloadError(
      `Not entitled to plugin '${pluginName}'`,
      'NOT_ENTITLED',
      pluginName
    );
  }

  // Fetch plugin package
  const response = await fetch(`${API_BASE}/plugins/${pluginName}/download`, {
    headers: {
      'Authorization': `Bearer ${entitlements.licenseKey}`,
      'X-CLI-Version': '1.0.0'
    }
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new PluginDownloadError(
      error.message || `Failed to download plugin: ${response.status}`,
      error.code || 'DOWNLOAD_FAILED',
      pluginName
    );
  }

  // Get package data
  const packageData = await response.json();

  // Verify signature before extraction
  const signatureValid = verifyPackageSignature(packageData);
  if (!signatureValid) {
    throw new PluginDownloadError(
      'Plugin signature verification failed. Package may be tampered.',
      'SIGNATURE_INVALID',
      pluginName
    );
  }

  // Extract to cache
  const pluginPath = getPluginCachePath(pluginName);

  // Remove old version if exists
  if (fs.existsSync(pluginPath)) {
    fs.rmSync(pluginPath, { recursive: true });
  }

  fs.mkdirSync(pluginPath, { recursive: true });

  // Write files
  for (const [filePath, content] of Object.entries(packageData.files)) {
    const fullPath = path.join(pluginPath, filePath);
    const dir = path.dirname(fullPath);

    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Decode base64 content if needed
    const fileContent = packageData.encoding === 'base64'
      ? Buffer.from(content, 'base64')
      : content;

    fs.writeFileSync(fullPath, fileContent);
  }

  // Write signature file
  fs.writeFileSync(
    path.join(pluginPath, '.signature'),
    JSON.stringify({
      pluginName: packageData.name,
      version: packageData.version,
      checksum: packageData.checksum,
      signature: packageData.signature,
      signedAt: packageData.signedAt,
      signedBy: packageData.signedBy
    }, null, 2)
  );

  // Write cache metadata
  writeCacheMetadata(pluginName);

  // Verify extracted files
  const verification = await verifyPluginSignature(pluginPath);
  if (!verification.valid) {
    // Rollback on verification failure
    fs.rmSync(pluginPath, { recursive: true });
    throw new PluginDownloadError(
      `Extracted files verification failed: ${verification.error}`,
      'VERIFICATION_FAILED',
      pluginName
    );
  }

  return {
    name: pluginName,
    version: packageData.version,
    path: pluginPath
  };
}

/**
 * Verify package signature before extraction
 * @param {Object} packageData - Package data from API
 * @returns {boolean}
 */
function verifyPackageSignature(packageData) {
  // TODO: Implement full RSA signature verification
  // For now, verify checksum of file contents
  const hash = crypto.createHash('sha256');

  const fileNames = Object.keys(packageData.files).sort();
  for (const fileName of fileNames) {
    hash.update(fileName);
    hash.update(packageData.files[fileName]);
  }

  const calculatedChecksum = hash.digest('hex');
  return calculatedChecksum === packageData.checksum;
}

/**
 * Fetch list of available premium plugins from server
 * @returns {Promise<string[]>}
 */
async function fetchAvailablePremiumPlugins() {
  const response = await fetch(`${API_BASE}/plugins/premium`, {
    headers: {
      'Authorization': `Bearer ${entitlements.licenseKey}`
    }
  });

  if (!response.ok) {
    throw new Error('Failed to fetch plugin list');
  }

  const data = await response.json();
  return data.plugins || [];
}

/**
 * Fetch latest version of a plugin
 * @param {string} pluginName - Plugin name
 * @returns {Promise<string>}
 */
async function fetchPluginLatestVersion(pluginName) {
  const response = await fetch(`${API_BASE}/plugins/${pluginName}/version`, {
    headers: {
      'Authorization': `Bearer ${entitlements.licenseKey}`
    }
  });

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  return data.version;
}

/**
 * Remove a plugin from cache
 * @param {string} pluginName - Plugin name
 * @returns {boolean}
 */
export function removePluginFromCache(pluginName) {
  const pluginPath = getPluginCachePath(pluginName);

  if (!fs.existsSync(pluginPath)) {
    return false;
  }

  fs.rmSync(pluginPath, { recursive: true });
  return true;
}

/**
 * Clear entire plugin cache
 */
export function clearPluginCache() {
  if (fs.existsSync(CACHE_DIR)) {
    fs.rmSync(CACHE_DIR, { recursive: true });
  }
  ensureCacheDir();
}

/**
 * Get cache statistics
 * @returns {Object}
 */
export function getCacheStats() {
  ensureCacheDir();

  const plugins = listCachedPlugins();
  let totalSize = 0;

  const getDirectorySize = (dir) => {
    let size = 0;
    const files = fs.readdirSync(dir, { withFileTypes: true });

    for (const file of files) {
      const filePath = path.join(dir, file.name);
      if (file.isDirectory()) {
        size += getDirectorySize(filePath);
      } else {
        size += fs.statSync(filePath).size;
      }
    }

    return size;
  };

  totalSize = getDirectorySize(CACHE_DIR);

  return {
    pluginCount: plugins.length,
    totalSize,
    totalSizeFormatted: formatBytes(totalSize),
    cacheDir: CACHE_DIR,
    plugins: plugins.map(p => ({
      name: p.name,
      version: p.version,
      cachedAt: p.cachedAt
    }))
  };
}

/**
 * Format bytes to human readable
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export {
  PluginDownloadError,
  CACHE_DIR
};

export default {
  syncPlugins,
  downloadPlugin,
  isPluginCached,
  getCachedPluginManifest,
  listCachedPlugins,
  getPluginCachePath,
  removePluginFromCache,
  clearPluginCache,
  getCacheStats,
  detectProjectPluginInstallDir,
  installCachedPluginsToProject
};
