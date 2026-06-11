const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import { getApiRoutePath, normalizeFrameworkName } from '../../../../core/framework-patterns/index.js';
/**
 * Real-time Feature Generator
 *
 * Generates real-time functionality with Pusher, Ably, or Socket.IO.
 * Includes channels, presence, and React hooks.
 * Returns array of { path, content } for idempotent generation.
 */

/**
 * Generate real-time feature files
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const provider = config.plugins?.['feature-realtime']?.provider || 'pusher';
  const framework = normalizeFrameworkName(config.framework || context?.framework || 'next');

  // Core realtime client and server
  files.push(generateRealtimeClient(provider));
  files.push(generateRealtimeServer(provider));
  files.push(generateChannels());

  // Providers
  files.push(generateProviderIndex());
  files.push(generatePusherProvider());
  files.push(generateAblyProvider());
  files.push(generateSocketIOProvider());

  // API routes
  files.push(generateTriggerRoute(framework));
  files.push(generatePresenceRoute(framework));

  // React hooks
  files.push(generateUseChannel(framework));
  files.push(generateUsePresence(framework));
  files.push(generateUseEvent(framework));

  // Components
  files.push(generatePresenceList(framework));
  files.push(generateConnectionStatus(framework));

  // Env example
  files.push(generateEnvExample());

  return files;
}

function generateRealtimeClient(provider) {
  return {
    path: 'lib/realtime/client.ts',
    content: readTemplate('extracted', 'generateRealtimeClient.tpl')
  };
}

function generateRealtimeServer(provider) {
  return {
    path: 'lib/realtime/server.ts',
    content: readTemplate('extracted', 'generateRealtimeServer.tpl')
  };
}

function generateChannels() {
  return {
    path: 'lib/realtime/channels.ts',
    content: readTemplate('extracted', 'generateChannels.tpl')
  };
}

function generateProviderIndex() {
  return {
    path: 'lib/realtime/providers/index.ts',
    content: readTemplate('extracted', 'generateProviderIndex.tpl')
  };
}

function generatePusherProvider() {
  return {
    path: 'lib/realtime/providers/pusher.ts',
    content: readTemplate('extracted', 'generatePusherProvider.tpl')
  };
}

function generateAblyProvider() {
  return {
    path: 'lib/realtime/providers/ably.ts',
    content: readTemplate('extracted', 'generateAblyProvider.tpl')
  };
}

function generateSocketIOProvider() {
  return {
    path: 'lib/realtime/providers/socketio.ts',
    content: readTemplate('extracted', 'generateSocketIOProvider.tpl')
  };
}

function generateUseChannel(framework = 'next') {
  const normalized = normalizeFrameworkName(framework || 'next');
  return {
    path: 'hooks/useChannel.ts',
    content: normalized === 'nuxt'
      ? readTemplate('extracted', 'generateUseChannelNuxt.tpl')
      : normalized === 'svelte'
        ? readTemplate('extracted', 'generateUseChannelSvelte.tpl')
      : readTemplate('extracted', 'generateUseChannel.tpl')
  };
}

function generateUsePresence(framework = 'next') {
  const normalized = normalizeFrameworkName(framework || 'next');
  return {
    path: 'hooks/usePresence.ts',
    content: normalized === 'nuxt'
      ? readTemplate('extracted', 'generateUsePresenceNuxt.tpl')
      : normalized === 'svelte'
        ? readTemplate('extracted', 'generateUsePresenceSvelte.tpl')
      : readTemplate('extracted', 'generateUsePresence.tpl')
  };
}

function generateUseEvent(framework = 'next') {
  const normalized = normalizeFrameworkName(framework || 'next');
  return {
    path: 'hooks/useEvent.ts',
    content: normalized === 'nuxt'
      ? readTemplate('extracted', 'generateUseEventNuxt.tpl')
      : normalized === 'svelte'
        ? readTemplate('extracted', 'generateUseEventSvelte.tpl')
      : readTemplate('extracted', 'generateUseEvent.tpl')
  };
}

function generatePresenceList(framework = 'next') {
  const normalized = normalizeFrameworkName(framework || 'next');
  return {
    path: normalized === 'nuxt'
      ? 'components/realtime/PresenceList.vue'
      : normalized === 'svelte'
        ? 'components/realtime/PresenceList.svelte'
        : 'components/realtime/PresenceList.tsx',
    content: normalized === 'nuxt'
      ? readTemplate('extracted', 'generatePresenceListNuxt.tpl')
      : normalized === 'svelte'
        ? readTemplate('extracted', 'generatePresenceListSvelte.tpl')
        : readTemplate('extracted', 'generatePresenceList.tpl')
  };
}

function generateConnectionStatus(framework = 'next') {
  const normalized = normalizeFrameworkName(framework || 'next');
  return {
    path: normalized === 'nuxt'
      ? 'components/realtime/ConnectionStatus.vue'
      : normalized === 'svelte'
        ? 'components/realtime/ConnectionStatus.svelte'
        : 'components/realtime/ConnectionStatus.tsx',
    content: normalized === 'nuxt'
      ? readTemplate('extracted', 'generateConnectionStatusNuxt.tpl')
      : normalized === 'svelte'
        ? readTemplate('extracted', 'generateConnectionStatusSvelte.tpl')
        : readTemplate('extracted', 'generateConnectionStatus.tpl')
  };
}

function generateTriggerRoute(framework) {
  const routePath = getApiRoutePath(framework, '/realtime/trigger');

  if (framework === 'remix') {
    return { path: routePath, content: readTemplate('extracted', 'generateTriggerRouteRemix.tpl') };
  }

  if (framework === 'nuxt') {
    return { path: routePath, content: readTemplate('extracted', 'generateTriggerRouteNuxt.tpl') };
  }

  if (framework === 'astro') {
    return { path: routePath, content: readTemplate('extracted', 'generateTriggerRouteAstro.tpl') };
  }

  if (framework === 'svelte') {
    return { path: routePath, content: readTemplate('extracted', 'generateTriggerRouteSvelte.tpl') };
  }

  return { path: routePath, content: readTemplate('extracted', 'generateTriggerRouteNext.tpl') };
}

function generatePresenceRoute(framework) {
  const routePath = getApiRoutePath(framework, '/realtime/presence');

  if (framework === 'remix') {
    return { path: routePath, content: readTemplate('extracted', 'generatePresenceRouteRemix.tpl') };
  }

  if (framework === 'nuxt') {
    return { path: routePath, content: readTemplate('extracted', 'generatePresenceRouteNuxt.tpl') };
  }

  if (framework === 'astro') {
    return { path: routePath, content: readTemplate('extracted', 'generatePresenceRouteAstro.tpl') };
  }

  if (framework === 'svelte') {
    return { path: routePath, content: readTemplate('extracted', 'generatePresenceRouteSvelte.tpl') };
  }

  return { path: routePath, content: readTemplate('extracted', 'generatePresenceRouteNext.tpl') };
}

function generateEnvExample() {
  return {
    path: '.env.realtime.example',
    content: readTemplate('extracted', 'generateEnvExample.tpl')
  };
}

export default { generate };
