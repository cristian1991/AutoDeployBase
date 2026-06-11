import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Search Feature Generator
 *
 * Generates full-text search with Algolia, Meilisearch, or Typesense.
 * Returns array of { path, content } for idempotent generation.
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { getApiRoutePath, normalizeFrameworkName } from '../../../../core/framework-patterns/index.js';

/**
 * Generate search feature files
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const provider = config.plugins?.['feature-search']?.provider || 'meilisearch';
  const framework = normalizeFrameworkName(config.framework || context?.framework || 'next');

  // Core search client
  files.push(generateSearchClient(provider));
  files.push(generateIndexer(provider));

  // Providers
  files.push(generateProviderIndex());
  files.push(generateAlgoliaProvider());
  files.push(generateMeilisearchProvider());
  files.push(generateTypesenseProvider());

  // API routes
  files.push(generateSearchRoute(framework));
  files.push(generateIndexRoute(framework));

  // Components
  files.push(generateSearchBox(framework));
  files.push(generateSearchResults(framework));
  files.push(generateSearchModal(framework));

  // Env example
  files.push(generateEnvExample());

  return files;
}

function generateSearchClient(provider) {
  return {
    path: 'lib/search/client.ts',
    content: readTemplate('extracted', 'generateSearchClient.tpl')
  };
}

function generateIndexer(provider) {
  return {
    path: 'lib/search/indexer.ts',
    content: readTemplate('extracted', 'generateIndexer.tpl')
  };
}

function generateProviderIndex() {
  return {
    path: 'lib/search/providers/index.ts',
    content: readTemplate('extracted', 'generateProviderIndex.tpl')
  };
}

function generateAlgoliaProvider() {
  return {
    path: 'lib/search/providers/algolia.ts',
    content: readTemplate('extracted', 'generateAlgoliaProvider.tpl')
  };
}

function generateMeilisearchProvider() {
  return {
    path: 'lib/search/providers/meilisearch.ts',
    content: readTemplate('extracted', 'generateMeilisearchProvider.tpl')
  };
}

function generateTypesenseProvider() {
  return {
    path: 'lib/search/providers/typesense.ts',
    content: readTemplate('extracted', 'generateTypesenseProvider.tpl')
  };
}

function generateSearchRoute(framework) {
  const path = getApiRoutePath(framework, '/search');

  if (framework === 'remix') {
    return {
      path,
      content: readTemplate('extracted', 'generateSearchRoute.tpl')
    };
  }

  if (framework === 'nuxt') {
    return {
      path,
      content: readTemplate('extracted', 'loader.tpl')
    };
  }

  if (framework === 'astro') {
    return {
      path,
      content: readTemplate('extracted', 'loaderAstro.tpl')
    };
  }

  if (framework === 'svelte') {
    return {
      path,
      content: readTemplate('extracted', 'loaderSvelte.tpl')
    };
  }

  return {
    path,
    content: readTemplate('extracted', 'loader-2.tpl')
  };
}

function generateIndexRoute(framework) {
  const path = getApiRoutePath(framework, '/search/index');

  if (framework === 'remix') {
    return {
      path,
      content: readTemplate('extracted', 'generateIndexRoute.tpl')
    };
  }

  if (framework === 'nuxt') {
    return {
      path,
      content: readTemplate('extracted', 'action.tpl')
    };
  }

  if (framework === 'astro') {
    return {
      path,
      content: readTemplate('extracted', 'actionAstro.tpl')
    };
  }

  if (framework === 'svelte') {
    return {
      path,
      content: readTemplate('extracted', 'actionSvelte.tpl')
    };
  }

  return {
    path,
    content: readTemplate('extracted', 'action-2.tpl')
  };
}

function generateSearchBox(framework = 'next') {
  const normalized = normalizeFrameworkName(framework || 'next');
  return {
    path: normalized === 'nuxt'
      ? 'components/search/SearchBox.vue'
      : normalized === 'astro'
        ? 'components/search/SearchBox.tsx'
      : normalized === 'svelte'
        ? 'components/search/SearchBox.svelte'
        : 'components/search/SearchBox.tsx',
    content: normalized === 'nuxt'
      ? readTemplate('extracted', 'generateSearchBoxNuxt.tpl')
      : normalized === 'astro'
        ? readTemplate('extracted', 'generateSearchBox.tpl')
      : normalized === 'svelte'
        ? readTemplate('extracted', 'generateSearchBoxSvelte.tpl')
        : readTemplate('extracted', 'generateSearchBox.tpl')
  };
}

function generateSearchResults(framework = 'next') {
  const normalized = normalizeFrameworkName(framework || 'next');
  return {
    path: normalized === 'nuxt'
      ? 'components/search/SearchResults.vue'
      : normalized === 'astro'
        ? 'components/search/SearchResults.tsx'
      : normalized === 'svelte'
        ? 'components/search/SearchResults.svelte'
        : 'components/search/SearchResults.tsx',
    content: normalized === 'nuxt'
      ? readTemplate('extracted', 'generateSearchResultsNuxt.tpl')
      : normalized === 'astro'
        ? readTemplate('extracted', 'generateSearchResults.tpl')
      : normalized === 'svelte'
        ? readTemplate('extracted', 'generateSearchResultsSvelte.tpl')
        : readTemplate('extracted', 'generateSearchResults.tpl')
  };
}

function generateSearchModal(framework = 'next') {
  const normalized = normalizeFrameworkName(framework || 'next');
  return {
    path: normalized === 'nuxt'
      ? 'components/search/SearchModal.vue'
      : normalized === 'astro'
        ? 'components/search/SearchModal.tsx'
      : normalized === 'svelte'
        ? 'components/search/SearchModal.svelte'
        : 'components/search/SearchModal.tsx',
    content: normalized === 'nuxt'
      ? readTemplate('extracted', 'generateSearchModalNuxt.tpl')
      : normalized === 'astro'
        ? readTemplate('extracted', 'generateSearchModal.tpl')
      : normalized === 'svelte'
        ? readTemplate('extracted', 'generateSearchModalSvelte.tpl')
        : readTemplate('extracted', 'generateSearchModal.tpl')
  };
}

function generateEnvExample() {
  return {
    path: '.env.search.example',
    content: readTemplate('extracted', 'generateEnvExample.tpl')
  };
}

export default { generate };
