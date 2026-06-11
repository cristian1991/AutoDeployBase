/**
 * Plugin Registry
 *
 * Manages plugin registration and dependency resolution
 */

import { discoverPlugins, loadPlugin } from './plugin-loader.js';

class PluginRegistry {
  constructor() {
    this.plugins = new Map();
    this.loaded = false;
  }

  /**
   * Initialize the registry by discovering all plugins
   */
  async initialize() {
    if (this.loaded) return;

    const discovered = await discoverPlugins();

    for (const plugin of discovered) {
      this.plugins.set(plugin.name, plugin);
    }

    this.loaded = true;
    console.log(`Loaded ${this.plugins.size} plugins`);
  }

  /**
   * Get a plugin by name
   * @param {string} name - Plugin name
   * @returns {Object|undefined} Plugin manifest
   */
  get(name) {
    return this.plugins.get(name);
  }

  /**
   * Get all plugins
   * @returns {Array} All registered plugins
   */
  getAll() {
    return Array.from(this.plugins.values());
  }

  /**
   * Get plugins by type
   * @param {string} type - Plugin type
   * @returns {Array} Plugins of specified type
   */
  getByType(type) {
    return this.getAll().filter(p => p.type === type);
  }

  /**
   * Get plugins by category
   * @param {string} category - Plugin category
   * @returns {Array} Plugins in specified category
   */
  getByCategory(category) {
    return this.getAll().filter(p => p.category === category);
  }

  /**
   * Check if a plugin exists
   * @param {string} name - Plugin name
   * @returns {boolean}
   */
  has(name) {
    return this.plugins.has(name);
  }

  /**
   * Load and instantiate a plugin generator
   * @param {string} name - Plugin name
   * @param {Object} config - Configuration for the plugin
   * @returns {Promise<Object>} Plugin instance
   */
  async loadGenerator(name, config = {}) {
    const loaded = await loadPlugin(name);

    if (loaded.generator) {
      // If generator exports a class, instantiate it
      if (typeof loaded.generator === 'function' &&
          loaded.generator.prototype &&
          loaded.generator.prototype.constructor) {
        return new loaded.generator(config);
      }
      return loaded.generator;
    }

    return loaded.manifest;
  }

  /**
   * Resolve plugin dependencies
   * @param {Array<string>} pluginNames - Names of plugins to resolve
   * @returns {Array<Object>} Ordered list of plugins with dependencies resolved
   */
  resolveDependencies(pluginNames) {
    const resolved = [];
    const seen = new Set();

    const resolve = (name) => {
      if (seen.has(name)) return;
      seen.add(name);

      const plugin = this.get(name);
      if (!plugin) {
        console.warn(`Plugin not found: ${name}`);
        return;
      }

      // Resolve plugin dependencies first
      if (plugin.pluginDependencies) {
        for (const dep of plugin.pluginDependencies) {
          resolve(dep);
        }
      }

      resolved.push(plugin);
    };

    for (const name of pluginNames) {
      resolve(name);
    }

    return resolved;
  }
}

// Singleton instance
const registry = new PluginRegistry();

export { registry, PluginRegistry };
export default registry;
