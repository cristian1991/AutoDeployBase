/**
 * AutoDeployBase Core Module
 *
 * Exports all core functionality for plugin management and code generation.
 *
 * Security Principles (see MONETIZATION_V2.md):
 * 1. No license checks in generated code
 * 2. Entitlements are resolution-only
 * 3. Premium introspection blocked for non-entitled users
 * 4. One-way archetype dependencies enforced
 * 5. Cloud services fail hard, never degrade silently
 */

// Plugin system
export {
  discoverPlugins,
  discoverPublicPlugins,
  loadPlugin,
  getPluginsByType,
  getPluginsByTier,
  validatePluginDependencies,
  resolvePluginsForGeneration,
  PLUGIN_TIERS,
  PLUGIN_CATEGORIES
} from './plugin-loader.js';

export { registry, PluginRegistry } from './plugin-registry.js';

// Entitlement system
export {
  entitlements,
  EntitlementManager,
  FREE_ENTITLEMENTS,
  TIER_ENTITLEMENTS
} from './entitlements.js';

// Cloud services (with hard-fail behavior)
export {
  cloudClient,
  CloudClient,
  CloudServiceError
} from './cloud-client.js';

// Artifact signing
export {
  calculatePluginChecksum,
  verifyPluginSignature,
  createPluginSignature,
  verifyAllCachedPlugins
} from './artifact-signing.js';

// Plugin distribution (download, cache, sync)
export {
  syncPlugins,
  downloadPlugin,
  isPluginCached,
  getCachedPluginManifest,
  listCachedPlugins,
  getPluginCachePath,
  removePluginFromCache,
  clearPluginCache,
  getCacheStats,
  PluginDownloadError
} from './plugin-downloader.js';

// Project generation (idempotent)
export {
  generateProject,
  readProjectConfig,
  applyConfigModifications,
  wouldChangeOutput,
  calculateConfigChecksum,
  GenerationError
} from './project-generator.js';

// Re-export core utilities from lib
export { parsePostgreSQLSchema } from '../lib/schema-parser.js';
export { generatePrismaSchema } from '../lib/prisma-generator.js';
export { generateAPIServer } from '../lib/api-generator.js';
export { generateClient } from '../lib/client-generator.js';

// Trigger system
export {
  initializeTriggers,
  triggerEvent,
  registerTrigger,
  unregisterTrigger,
  getRegisteredTriggers
} from '../lib/triggers/index.js';

export {
  generatePDFFromTemplate,
  generatePDFFromHTML,
  renderTemplateToHTML
} from '../lib/triggers/pdf-generator.js';

export {
  sendEmail,
  initializeEmailTransporter,
  verifyConnection as verifyEmailConnection
} from '../lib/triggers/email-sender.js';

export {
  executeWebhook,
  createWebhookSignature,
  verifyWebhookSignature,
  createWebhookHandler
} from '../lib/triggers/webhook-executor.js';
