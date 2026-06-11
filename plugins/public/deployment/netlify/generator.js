const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Netlify Deployment Generator
 *
 * Generates Netlify configuration files for various frameworks.
 * Supports edge functions, serverless, forms, and more.
 */

const PLUGIN_NAME = 'deploy-netlify';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate Netlify deployment files
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const framework = config.framework || context?.framework || 'next';

  // Generate netlify.toml
  files.push(generateNetlifyConfig(framework, config));

  // Generate headers file for security headers
  files.push(generateHeaders());

  // Generate redirects file
  files.push(generateRedirects(framework));

  // Generate edge function example (if supported)
  if (['next', 'nuxt', 'sveltekit', 'astro'].includes(framework)) {
    files.push(generateEdgeFunctionExample());
  }

  // Generate documentation
  files.push(generateDocs(framework));

  return files;
}

function generateNetlifyConfig(framework, config) {
  const projectName = config.name || 'my-app';

  const baseConfig = {
    next: `# Netlify Configuration for Next.js
# https://docs.netlify.com/configure-builds/file-based-configuration/

[build]
  command = "bun run build"
  publish = ".next"

# Next.js requires the Netlify Next.js Runtime
[[plugins]]
  package = "@netlify/plugin-nextjs"

# Environment variables
[build.environment]
  NODE_VERSION = "20"
  NETLIFY_USE_BUN = "true"

# Production context
[context.production]
  command = "bun run build"

# Deploy Preview context
[context.deploy-preview]
  command = "bun run build"

# Branch deploy context
[context.branch-deploy]
  command = "bun run build"

# Headers for security
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"

# Cache static assets
[[headers]]
  for = "/_next/static/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

# Redirects
[[redirects]]
  from = "/api/*"
  to = "/.netlify/functions/:splat"
  status = 200

# Functions configuration
[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
`,

    nuxt: `# Netlify Configuration for Nuxt
# https://docs.netlify.com/configure-builds/file-based-configuration/

[build]
  command = "bun run build"
  publish = ".output/public"

# Environment variables
[build.environment]
  NODE_VERSION = "20"
  NITRO_PRESET = "netlify"

# Production context
[context.production]
  command = "bun run build"

# Deploy Preview context
[context.deploy-preview]
  command = "bun run build"

# Headers for security
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"

# Cache static assets
[[headers]]
  for = "/_nuxt/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

# Functions configuration
[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
`,

    sveltekit: `# Netlify Configuration for SvelteKit
# https://docs.netlify.com/configure-builds/file-based-configuration/

[build]
  command = "bun run build"
  publish = "build"

# Environment variables
[build.environment]
  NODE_VERSION = "20"

# SvelteKit adapter-netlify handles most configuration
[[plugins]]
  package = "@sveltejs/adapter-netlify"

# Production context
[context.production]
  command = "bun run build"

# Deploy Preview context
[context.deploy-preview]
  command = "bun run build"

# Headers for security
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"

# Cache static assets
[[headers]]
  for = "/_app/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

# Functions configuration
[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
`,

    react: `# Netlify Configuration for React (Vite/CRA)
# https://docs.netlify.com/configure-builds/file-based-configuration/

[build]
  command = "bun run build"
  publish = "dist"

# Environment variables
[build.environment]
  NODE_VERSION = "20"

# Production context
[context.production]
  command = "bun run build"

# Deploy Preview context
[context.deploy-preview]
  command = "bun run build"

# SPA fallback - redirect all routes to index.html
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

# Headers for security
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"

# Cache static assets
[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

# Functions configuration
[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
`,

    astro: `# Netlify Configuration for Astro
# https://docs.netlify.com/configure-builds/file-based-configuration/

[build]
  command = "bun run build"
  publish = "dist"

# Environment variables
[build.environment]
  NODE_VERSION = "20"

# Astro with Netlify adapter
[[plugins]]
  package = "@astrojs/netlify"

# Production context
[context.production]
  command = "bun run build"

# Deploy Preview context
[context.deploy-preview]
  command = "bun run build"

# Headers for security
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"

# Cache static assets
[[headers]]
  for = "/_astro/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

# Functions configuration
[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"

# Edge Functions
[edge_functions]
  directory = "netlify/edge-functions"
`,

    remix: `# Netlify Configuration for Remix
# https://docs.netlify.com/configure-builds/file-based-configuration/

[build]
  command = "bun run build"
  publish = "public"

# Environment variables
[build.environment]
  NODE_VERSION = "20"

# Production context
[context.production]
  command = "bun run build"

# Deploy Preview context
[context.deploy-preview]
  command = "bun run build"

# Remix handles routing via functions
[[redirects]]
  from = "/*"
  to = "/.netlify/functions/server"
  status = 200

# Headers for security
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"

# Cache static assets
[[headers]]
  for = "/build/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

# Functions configuration
[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
`
  };

  return {
    path: 'netlify.toml',
    content: baseConfig[framework] || baseConfig.react
  };
}

function generateHeaders() {
  return {
    path: 'netlify/_headers',
    content: readTemplate('extracted', 'generateHeaders.tpl')
  };
}

function generateRedirects(framework) {
  let content = `# Redirects
# https://docs.netlify.com/routing/redirects/

# Force HTTPS
http://example.com/* https://example.com/:splat 301!

`;

  if (framework === 'react') {
    content += `# SPA fallback
/*    /index.html   200
`;
  }

  return {
    path: 'netlify/_redirects',
    content
  };
}

function generateEdgeFunctionExample() {
  return {
    path: 'netlify/edge-functions/hello.ts',
    content: readTemplate('extracted', 'generateEdgeFunctionExample.tpl')
  };
}

function generateDocs(framework) {
  return {
    path: 'docs/deployment-netlify.md',
    content: readTemplate('extracted', 'generateDocs.tpl')
  };
}

/**
 * Get plugin information
 */
export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'Netlify deployment configuration',
    compatibleWith: ['next', 'nuxt', 'sveltekit', 'react', 'remix', 'astro']
  };
}

export default { generate, getInfo };
