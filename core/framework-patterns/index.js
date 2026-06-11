/**
 * Framework Patterns
 *
 * Provides framework-specific patterns for:
 * - Provider/Context registration
 * - API route structures
 * - CSS/style injection
 * - Component imports
 * - File naming conventions
 */

import fs from 'fs';
import path from 'path';
import { nextPatterns } from './next.js';
import { nuxtPatterns } from './nuxt.js';
import { sveltePatterns } from './svelte.js';
import { remixPatterns } from './remix.js';
import { solidPatterns } from './solid.js';
import { astroPatterns } from './astro.js';

export const frameworkPatterns = {
  next: nextPatterns,
  nextjs: nextPatterns,
  react: nextPatterns,
  nuxt: nuxtPatterns,
  nuxtjs: nuxtPatterns,
  vue: nuxtPatterns,
  astro: astroPatterns,
  svelte: sveltePatterns,
  sveltekit: sveltePatterns,
  remix: remixPatterns,
  solid: solidPatterns,
  solidstart: solidPatterns
};

/**
 * Detect framework from project files
 * @param {string} projectPath - Path to the project
 * @returns {string} - Detected framework name
 */
export function detectFramework(projectPath) {
  // Check for framework-specific config files
  const configChecks = [
    { file: 'next.config.js', framework: 'next' },
    { file: 'next.config.mjs', framework: 'next' },
    { file: 'next.config.ts', framework: 'next' },
    { file: 'nuxt.config.js', framework: 'nuxt' },
    { file: 'nuxt.config.ts', framework: 'nuxt' },
    { file: 'astro.config.mjs', framework: 'astro' },
    { file: 'svelte.config.js', framework: 'sveltekit' },
    { file: 'remix.config.js', framework: 'remix' },
    { file: 'solid-start.config.ts', framework: 'solid' },
    { file: 'solid-start.config.js', framework: 'solid' }
  ];

  for (const check of configChecks) {
    if (fs.existsSync(path.join(projectPath, check.file))) {
      return check.framework;
    }
  }

  // Check package.json dependencies
  const pkgPath = path.join(projectPath, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      // Check in order of specificity
      if (deps['next']) return 'next';
      if (deps['nuxt']) return 'nuxt';
      if (deps['astro']) return 'astro';
      if (deps['@sveltejs/kit']) return 'sveltekit';
      if (deps['@remix-run/react'] || deps['@remix-run/node']) return 'remix';
      if (deps['solid-start']) return 'solid';
      if (deps['solid-js']) return 'solid';
      if (deps['svelte']) return 'svelte';
      if (deps['vue']) return 'nuxt';
      if (deps['react']) return 'next'; // Default React to Next.js patterns
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Check for directory structure hints
  if (
    fs.existsSync(path.join(projectPath, 'app')) &&
    fs.existsSync(path.join(projectPath, 'app', 'layout.tsx'))
  ) {
    return 'next';
  }

  if (
    fs.existsSync(path.join(projectPath, 'pages')) &&
    fs.existsSync(path.join(projectPath, 'nuxt.config.ts'))
  ) {
    return 'nuxt';
  }

  if (
    fs.existsSync(path.join(projectPath, 'src', 'pages')) &&
    fs.existsSync(path.join(projectPath, 'astro.config.mjs'))
  ) {
    return 'astro';
  }

  if (
    fs.existsSync(path.join(projectPath, 'src', 'routes')) &&
    fs.existsSync(path.join(projectPath, 'svelte.config.js'))
  ) {
    return 'sveltekit';
  }

  // Default to Next.js
  return 'next';
}

/**
 * Get patterns for a specific framework
 * @param {string} framework - Framework name
 * @returns {object} - Framework patterns object
 */
export function getPatterns(framework) {
  const normalized = framework.toLowerCase().replace(/[^a-z]/g, '');
  return frameworkPatterns[normalized] || frameworkPatterns.next;
}

/**
 * Normalize framework alias to canonical key.
 * @param {string} framework
 * @returns {string}
 */
export function normalizeFrameworkName(framework) {
  const normalized = String(framework || 'next').toLowerCase().replace(/[^a-z]/g, '');
  if (['next', 'nextjs', 'react'].includes(normalized)) return 'next';
  if (['nuxt', 'nuxtjs', 'vue'].includes(normalized)) return 'nuxt';
  if (normalized === 'astro') return 'astro';
  if (['svelte', 'sveltekit'].includes(normalized)) return 'svelte';
  if (['solid', 'solidstart'].includes(normalized)) return 'solid';
  if (normalized === 'remix') return 'remix';
  return 'next';
}

/**
 * Resolve framework-specific API route file path from a logical route.
 * routePath examples: "/search", "search", "/ai/context"
 * @param {string} framework
 * @param {string} routePath
 * @returns {string}
 */
export function getApiRoutePath(framework, routePath) {
  const frameworkName = normalizeFrameworkName(framework);
  const patterns = getPatterns(frameworkName);
  const normalizedRoute = String(routePath || '/').startsWith('/')
    ? String(routePath || '/')
    : `/${String(routePath || '')}`;

  if (frameworkName === 'remix' && patterns.resourceRoute?.path) {
    const remixApiRoute = normalizedRoute.startsWith('/api/')
      ? normalizedRoute
      : `/api${normalizedRoute}`;
    return patterns.resourceRoute.path(remixApiRoute);
  }

  if (patterns.apiRoute?.path) {
    return patterns.apiRoute.path(normalizedRoute);
  }

  // Fallback to Next-compatible path if framework has no API helper.
  return `app/api${normalizedRoute}/route.ts`;
}

/**
 * Get the Mitosis target name for a framework
 * @param {string} framework - Framework name
 * @returns {string} - Mitosis target name (react, vue, svelte, solid, qwik)
 */
export function getMitosisTarget(framework) {
  const targetMap = {
    next: 'react',
    nextjs: 'react',
    react: 'react',
    nuxt: 'vue',
    nuxtjs: 'vue',
    vue: 'vue',
    svelte: 'svelte',
    sveltekit: 'svelte',
    remix: 'react',
    solid: 'solid',
    solidstart: 'solid',
    qwik: 'qwik'
  };

  return targetMap[framework.toLowerCase()] || 'react';
}

/**
 * Get file extension for compiled Mitosis components
 * @param {string} framework - Framework name
 * @returns {string} - File extension
 */
export function getComponentExtension(framework) {
  const patterns = getPatterns(framework);
  return patterns.extensions?.component || '.tsx';
}

/**
 * Get the compiled component directory for a framework
 * @param {string} pluginPath - Path to the plugin
 * @param {string} framework - Framework name
 * @returns {string} - Path to compiled components
 */
export function getCompiledPath(pluginPath, framework) {
  const target = getMitosisTarget(framework);
  return path.join(pluginPath, 'compiled', target);
}

/**
 * Check if a plugin has compiled components for a framework
 * @param {string} pluginPath - Path to the plugin
 * @param {string} framework - Framework name
 * @returns {boolean}
 */
export function hasCompiledComponents(pluginPath, framework) {
  const compiledPath = getCompiledPath(pluginPath, framework);
  return fs.existsSync(compiledPath);
}

/**
 * Get list of supported frameworks
 * @returns {string[]}
 */
export function getSupportedFrameworks() {
  return ['next', 'nuxt', 'astro', 'sveltekit', 'remix', 'solid'];
}

/**
 * Generate a provider wrapper for the target framework
 * @param {string} framework - Framework name
 * @param {object} provider - Provider configuration
 * @returns {object} - Generated code and file path
 */
export function generateProviderWrapper(framework, provider) {
  const patterns = getPatterns(framework);

  switch (framework) {
  case 'next':
  case 'remix':
    return {
      import: `import { ${provider.name} } from '${provider.importPath}';`,
      open: `<${provider.name}${provider.props ? ' ' + formatProps(provider.props) : ''}>`,
      close: `</${provider.name}>`
    };

  case 'nuxt':
  case 'vue':
    // Nuxt uses plugins for providers
    return {
      pluginContent: patterns.plugin.providerTemplate(
        provider.name,
        provider.importPath,
        provider
      ),
      pluginPath: patterns.plugin.path(provider.name.toLowerCase())
    };

  case 'svelte':
    // Svelte uses layout wrapping
    return {
      import: `import ${provider.name} from '${provider.importPath}';`,
      wrapper: `<${provider.name}${provider.props ? ' ' + formatSvelteProps(provider.props) : ''}><slot /></${provider.name}>`
    };

  case 'solid':
    return {
      import: `import { ${provider.name} } from '${provider.importPath}';`,
      open: `<${provider.name}${provider.props ? ' ' + formatProps(provider.props) : ''}>`,
      close: `</${provider.name}>`
    };

  default:
    return {
      import: `import { ${provider.name} } from '${provider.importPath}';`,
      open: `<${provider.name}>`,
      close: `</${provider.name}>`
    };
  }
}

/**
 * Format props for JSX
 */
function formatProps(props) {
  return Object.entries(props)
    .map(([key, value]) => {
      if (typeof value === 'string') {
        return `${key}="${value}"`;
      }
      return `${key}={${JSON.stringify(value)}}`;
    })
    .join(' ');
}

/**
 * Format props for Svelte
 */
function formatSvelteProps(props) {
  return Object.entries(props)
    .map(([key, value]) => {
      if (typeof value === 'string') {
        return `${key}="${value}"`;
      }
      return `${key}={${JSON.stringify(value)}}`;
    })
    .join(' ');
}

// Re-export all patterns
export { nextPatterns, nuxtPatterns, sveltePatterns, remixPatterns, solidPatterns };

export default {
  frameworkPatterns,
  detectFramework,
  getPatterns,
  getMitosisTarget,
  getComponentExtension,
  getCompiledPath,
  hasCompiledComponents,
  getSupportedFrameworks,
  generateProviderWrapper
};
