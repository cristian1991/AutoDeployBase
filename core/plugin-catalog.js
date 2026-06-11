import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const BUILT_IN_PLUGIN_DIRS = [
  path.join(REPO_ROOT, 'plugins', 'public'),
  path.join(REPO_ROOT, 'plugins', 'premium')
];

function walkManifestFiles(dir, results = []) {
  if (!fs.existsSync(dir)) {
    return results;
  }

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkManifestFiles(fullPath, results);
    } else if (entry.isFile() && entry.name === 'manifest.json') {
      results.push(fullPath);
    }
  }

  return results;
}

function sentenceShortDescription(description = '') {
  const normalized = String(description || '').trim();
  if (!normalized) {
    return '';
  }

  const firstSentence = normalized.match(/[^.!?]+[.!?]?/u)?.[0]?.trim() || normalized;
  return firstSentence.length <= 120 ? firstSentence : `${firstSentence.slice(0, 117).trimEnd()}...`;
}

function normalizePriceDollars(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 0;
  }

  return Math.round(value * 100) / 100;
}

function normalizeCatalogEntry(manifestPath) {
  const pluginPath = path.dirname(manifestPath);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const sourceTier = String(manifest.tier || '').toLowerCase();

  if (sourceTier !== 'public' && sourceTier !== 'premium') {
    return null;
  }

  return {
    slug: manifest.name,
    name: manifest.displayName || manifest.name,
    description: manifest.description || '',
    shortDesc: manifest.shortDesc || sentenceShortDescription(manifest.description),
    version: manifest.version || '1.0.0',
    category: manifest.category || manifest.type || 'plugins',
    tier: sourceTier === 'premium' ? 'premium' : 'free',
    sourceTier,
    type: manifest.type || 'features',
    price: normalizePriceDollars(manifest.price),
    currency: manifest.currency || 'USD',
    isFeatured: Boolean(manifest.isFeatured),
    isActive: manifest.isActive !== false,
    icon: manifest.icon || manifest.adminMenu?.icon || null,
    minTier: manifest.minTier || 'pro',
    documentation: manifest.documentation || null,
    features: Array.isArray(manifest.features) ? manifest.features : [],
    generates: manifest.generates || null,
    envVariables: Array.isArray(manifest.envVariables) ? manifest.envVariables : [],
    dependencies: manifest.dependencies || {},
    pluginDependencies: Array.isArray(manifest.pluginDependencies) ? manifest.pluginDependencies : [],
    modifies: Array.isArray(manifest.modifies) ? manifest.modifies : [],
    manifestPath,
    pluginPath,
  };
}

function sortCatalogEntries(entries) {
  return entries.sort((left, right) => {
    if (left.tier !== right.tier) {
      return left.tier === 'premium' ? -1 : 1;
    }

    if (left.isFeatured !== right.isFeatured) {
      return left.isFeatured ? -1 : 1;
    }

    return left.name.localeCompare(right.name);
  });
}

export function listBuiltInCatalogPlugins() {
  const entries = BUILT_IN_PLUGIN_DIRS
    .flatMap((dir) => walkManifestFiles(dir))
    .map((manifestPath) => normalizeCatalogEntry(manifestPath))
    .filter(Boolean);

  return sortCatalogEntries(entries);
}

export function listPremiumCatalogPlugins() {
  return listBuiltInCatalogPlugins().filter((plugin) => plugin.sourceTier === 'premium');
}

export function buildPremiumPricingCatalog() {
  return Object.fromEntries(
    listPremiumCatalogPlugins().map((plugin) => [
      plugin.slug,
      {
        price: plugin.price,
        currency: plugin.currency,
        category: plugin.category,
        displayName: plugin.name,
        description: plugin.description,
      },
    ])
  );
}

export function buildPremiumRegistry() {
  const plugins = Object.fromEntries(
    listPremiumCatalogPlugins().map((plugin) => [
      plugin.slug,
      {
        name: plugin.slug,
        displayName: plugin.name,
        description: plugin.description,
        version: plugin.version,
        tier: 'premium',
        type: plugin.type,
        category: plugin.category,
        minTier: plugin.minTier,
        icon: plugin.icon,
        price: plugin.price,
        currency: plugin.currency,
        features: plugin.features,
        generates: plugin.generates,
        envVariables: plugin.envVariables,
        dependencies: plugin.dependencies,
        pluginDependencies: plugin.pluginDependencies,
        modifies: plugin.modifies,
        documentation: plugin.documentation,
      },
    ])
  );

  return {
    $schema: './registry.schema.json',
    version: '1.0.0',
    description: 'Premium plugin registry - generated from premium plugin manifests. Actual plugin code is downloaded from the plugin server after license validation.',
    plugins,
    notes: {
      sourceOfTruth: 'Premium plugin manifests under plugins/premium/**/manifest.json',
      distribution: 'Premium plugin code is NOT included in the public catalog response. Registry metadata is generated from manifests.',
      security: 'All plugin packages are signed and checksummed. Signature verification is required before use.',
      updates: "Run 'node scripts/sync-plugin-catalog.js' after changing premium manifests.",
    },
  };
}
