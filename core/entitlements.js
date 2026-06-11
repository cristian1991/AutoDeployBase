/**
 * Entitlement System
 *
 * Manages license validation and entitlements using plugin-based approach.
 * Supports one-time plugin purchases, lifetime bundles, and community marketplace.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { PREMIUM_PLUGIN_PRICING } from './pricing.js';

// API base URL - uses local plugin server in development
const API_BASE_URL = process.env.AUTODEPLOYBASE_API_URL || 'http://localhost:3005';

/**
 * Free tier entitlements - always available
 * All archetypes are free, only plugins are gated
 */
const FREE_ENTITLEMENTS = {
  tier: 'free',
  purchasedPlugins: [],  // No premium plugins
  lifetimeBundle: false,
  purchaseDate: null,
  updatesUntil: null,
  // Cloud limits for free users
  cloud: {
    previews: 5,
    teamMembers: 1
  },
  expiresAt: null  // Never expires
};

/**
 * Tier entitlements for testing compatibility
 * Note: New GLM monetization is plugin-based, not tier-based.
 * These constants exist for backward compatibility with tests.
 */
const TIER_ENTITLEMENTS = {
  free: {
    tier: 'free',
    plugins: [],
    archetypes: ['blank'],
    cloud: {
      previews: 5,
      teamMembers: 1
    }
  },
  pro: {
    tier: 'pro',
    plugins: ['payments-stripe', 'teams'],
    archetypes: ['blank', 'saas', 'ecommerce', 'cms', 'marketplace'],
    cloud: {
      previews: 50,
      teamMembers: 5
    }
  },
  team: {
    tier: 'team',
    plugins: ['payments-stripe', 'teams', 'rbac'],
    archetypes: ['blank', 'saas', 'ecommerce', 'cms', 'marketplace'],
    cloud: {
      previews: 100,
      teamMembers: 10
    }
  },
  enterprise: {
    tier: 'enterprise',
    plugins: '*',
    archetypes: '*',
    cloud: {
      previews: -1,
      teamMembers: -1
    }
  }
};

/**
 * Entitlement manifest structure
 * @typedef {Object} EntitlementManifest
 * @property {string} tier - License tier (free, pro, team, enterprise, or bundle)
 * @property {string[]} purchasedPlugins - List of purchased premium plugin names
 * @property {boolean} lifetimeBundle - Whether user has lifetime bundle
 * @property {Date|null} purchaseDate - Date of first purchase
 * @property {Date|null} updatesUntil - Date until updates are included
 * @property {Object} cloud - Cloud service limits
 * @property {number} cloud.previews - Monthly preview limit
 * @property {number} cloud.teamMembers - Team member limit
 * @property {Date|null} expiresAt - License expiration date
 * @property {Object} communityPlugins - Community plugin entitlements
 * @property {string[]} communityPlugins.owned - Owned community plugins
 */

class EntitlementManager {
  constructor() {
    this.entitlements = { ...FREE_ENTITLEMENTS };
    this.licenseKey = null;
    this.validated = false;
    this.cachedAt = null;
  }

  /**
   * Initialize with a license key
   * @param {string|null} key - License key or null for free tier
   */
  async initialize(key = null) {
    this.licenseKey = key;

    if (!key) {
      this.entitlements = { ...FREE_ENTITLEMENTS };
      this.validated = true;
      return;
    }

    // Try to validate online first
    try {
      await this.validateOnline(key);
    } catch (error) {
      // Fall back to cached license if offline
      const cached = await this.loadCachedEntitlements(key);
      if (cached) {
        this.entitlements = cached;
        this.validated = true;
        console.warn('Using cached license (offline mode)');
      } else {
        console.error('License validation failed:', error.message);
        this.entitlements = { ...FREE_ENTITLEMENTS };
        this.validated = false;
      }
    }
  }

  /**
   * Validate license with server
   * @param {string} key - License key
   */
  async validateOnline(key) {
    const response = await fetch(`${API_BASE_URL}/v1/license/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ licenseKey: key })
    });

    if (!response.ok) {
      throw new Error('Invalid license key');
    }

    const data = await response.json();

    // Check if validation failed
    if (data.valid === false) {
      throw new Error(data.error || 'Invalid license key');
    }

    // Convert server response to entitlement manifest
    // Server returns: { tier, purchasedPlugins, lifetimeBundle, communityPlugins, expiresAt, cloud }
    this.entitlements = {
      tier: data.tier || 'free',
      purchasedPlugins: data.purchasedPlugins || [],
      lifetimeBundle: data.lifetimeBundle || false,
      purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
      updatesUntil: data.updatesUntil ? new Date(data.updatesUntil) : null,
      communityPlugins: data.communityPlugins || { owned: [] },
      cloud: data.cloud || { previews: 5, teamMembers: 1 },
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null
    };

    this.validated = true;
    this.cachedAt = new Date();

    // Cache for offline use
    await this.cacheEntitlements(key, this.entitlements);
  }

  /**
   * Check if a premium plugin is available (owned)
   * @param {string} pluginName - Plugin name
   * @returns {boolean}
   */
  hasPlugin(pluginName) {
    // Check if user has lifetime bundle
    if (this.entitlements.lifetimeBundle) {
      return true;
    }

    // Check individual plugin ownership
    return this.entitlements.purchasedPlugins.includes(pluginName);
  }

  /**
   * Check if an archetype is available
   * ALL archetypes are free in the new model
   * @param {string} archetypeName - Archetype name
   * @returns {boolean} Always true for all users
   */
  hasArchetype(_archetypeName) {
    // All archetypes are now free
    return true;
  }

  /**
   * Check if a community plugin is owned
   * @param {string} pluginId - Community plugin ID (author/plugin-name)
   * @returns {boolean}
   */
  hasCommunityPlugin(pluginId) {
    return this.entitlements.communityPlugins?.owned?.includes(pluginId) || false;
  }

  /**
   * Get cloud service limit
   * @param {string} service - Service name (previews, teamMembers)
   * @returns {number} Limit (-1 for unlimited)
   */
  getCloudLimit(service) {
    return this.entitlements.cloud?.[service] ?? 0;
  }

  /**
   * Check if license is expired
   * @returns {boolean}
   */
  isExpired() {
    if (!this.entitlements.expiresAt) return false;
    return new Date() > new Date(this.entitlements.expiresAt);
  }

  /**
   * Check if updates are still available
   * @returns {boolean}
   */
  hasUpdatesAvailable() {
    if (!this.entitlements.updatesUntil) return true; // Free tier always has updates
    return new Date() <= new Date(this.entitlements.updatesUntil);
  }

  /**
   * Get current tier
   * @returns {string}
   */
  getTier() {
    return this.entitlements.tier;
  }

  /**
   * Get full entitlements manifest
   * @returns {EntitlementManifest}
   */
  getEntitlements() {
    return { ...this.entitlements };
  }

  /**
   * Get required plugins for an archetype
   * @param {string} archetypeName - Archetype name
   * @returns {Object} { required: string[], missing: string[], totalCost: number }
   */
  getRequiredPluginsForArchetype(archetypeName) {
    // Define required plugins for each archetype
    const archetypeRequirements = {
      blank: [],
      saas: ['payments-stripe', 'teams'],
      ecommerce: ['payments-stripe'],
      cms: ['email-templates', 'admin-panel'],
      marketplace: ['teams', 'rbac', 'payments-stripe']
    };

    const required = archetypeRequirements[archetypeName] || [];
    const missing = required.filter(plugin => !this.hasPlugin(plugin));
    const totalCost = missing.reduce((sum, plugin) => {
      const pricing = PREMIUM_PLUGIN_PRICING[plugin];
      return sum + (pricing?.price || 0);
    }, 0);

    return { required, missing, totalCost };
  }

  /**
   * Get plugin pricing information
   * @param {string} pluginName - Plugin name
   * @returns {Object|null} Plugin pricing info or null if not found
   */
  getPluginPricing(pluginName) {
    return PREMIUM_PLUGIN_PRICING[pluginName] || null;
  }

  /**
   * Get all available premium plugins with pricing
   * @returns {Object} Map of plugin name to pricing info
   */
  getAllPluginPricing() {
    return { ...PREMIUM_PLUGIN_PRICING };
  }

  /**
   * Cache entitlements locally (not encrypted - comment in old code was misleading)
   * @param {string} key - License key
   * @param {Object} entitlements - Entitlements to cache
   */
  async cacheEntitlements(key, entitlements) {
    try {
      const cacheDir = path.join(process.env.HOME || process.env.USERPROFILE, '.autodeploybase');
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
      }

      const cacheFile = path.join(cacheDir, 'license.cache');
      const keyHash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);

      const cacheData = {
        keyHash,
        entitlements,
        cachedAt: new Date().toISOString()
      };

      fs.writeFileSync(cacheFile, JSON.stringify(cacheData, null, 2));
    } catch (error) {
      // Silent fail - caching is optional
      console.warn('Failed to cache entitlements:', error.message);
    }
  }

  /**
   * Load cached entitlements
   * @param {string} key - License key
   * @returns {Object|null} Cached entitlements or null
   */
  async loadCachedEntitlements(key) {
    try {
      const cacheDir = path.join(process.env.HOME || process.env.USERPROFILE, '.autodeploybase');
      const cacheFile = path.join(cacheDir, 'license.cache');

      if (!fs.existsSync(cacheFile)) return null;

      const cacheData = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
      const keyHash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);

      // Verify key hash matches
      if (cacheData.keyHash !== keyHash) return null;

      // Check cache age (max 7 days offline)
      const cachedAt = new Date(cacheData.cachedAt);
      const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
      if (Date.now() - cachedAt.getTime() > maxAge) return null;

      return cacheData.entitlements;
    } catch (error) {
      console.warn('Failed to load cached entitlements:', error.message);
      return null;
    }
  }

  /**
   * Get entitlements for a specific tier (for display/comparison)
   * @param {string} tier - Tier name (free, bundle, pro, team, enterprise)
   * @returns {Object}
   */
  static getTierEntitlements(tier) {
    if (TIER_ENTITLEMENTS[tier]) {
      return TIER_ENTITLEMENTS[tier];
    }
    return FREE_ENTITLEMENTS;
  }
}

// Singleton instance
const entitlements = new EntitlementManager();

export {
  entitlements,
  EntitlementManager,
  FREE_ENTITLEMENTS,
  TIER_ENTITLEMENTS,
  PREMIUM_PLUGIN_PRICING
};
export default entitlements;
