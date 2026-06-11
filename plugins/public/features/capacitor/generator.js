import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sdk from '../../../../core/plugin-sdk.js';
import { normalizeFrameworkName } from '../../../../core/framework-patterns/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PLUGIN_NAME = 'feature-capacitor';
const PLUGIN_VERSION = '1.0.0';

const FRAMEWORK_WEB_DIR = {
  next: 'out',
  remix: 'build/client',
  nuxt: '.output/public',
  astro: 'dist',
  svelte: 'build'
};

const FRAMEWORK_BUILD_COMMAND = {
  next: 'npm run build',
  remix: 'npm run build',
  nuxt: 'npm run build',
  astro: 'npm run build',
  svelte: 'npm run build'
};

const FRAMEWORK_SETUP_HINT = {
  next: 'Use a static/mobile-safe Next build target such as `output: \'export\'` before running `npx cap sync`.',
  remix: 'Use a client-emitting Remix build (`build/client`) or a static adapter flow before running `npx cap sync`.',
  nuxt: 'Use the generated Nuxt public output (`.output/public`) when syncing native platforms.',
  astro: 'Use the Astro static build output (`dist`) before syncing native platforms.',
  svelte: 'Use a static SvelteKit build output (`build`) with `adapter-static` before syncing native platforms.'
};

const FRAMEWORK_BOOTSTRAP_HINT = {
  next: 'Initialize the bridge from a client layout or provider entrypoint (for example `app/layout.tsx` or `app/providers.tsx`).',
  remix: 'Initialize the bridge from `app/root.tsx` or another client bootstrap entrypoint.',
  nuxt: 'Initialize the bridge from a client-only Nuxt plugin such as `plugins/capacitor.client.ts`.',
  astro: 'Initialize the bridge from a client island, layout script, or a small browser entrypoint loaded from your Astro shell.',
  svelte: 'Initialize the bridge from `src/routes/+layout.svelte` using `onMount`.'
};

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function slugifyProjectName(value) {
  return String(value || 'app')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'app';
}

function getFramework(config, context) {
  return normalizeFrameworkName(config.framework || context?.framework || sdk.detectFramework(context.projectPath) || 'next');
}

function renderCapacitorConfig(projectName, framework) {
  const slug = slugifyProjectName(projectName);
  const appName = projectName || 'AutoDeployBase App';
  const webDir = FRAMEWORK_WEB_DIR[framework] || 'dist';

  return `// @ts-nocheck
import type { CapacitorConfig } from '@capacitor/cli';

const appId = process.env.CAPACITOR_APP_ID || 'dev.autodeploybase.${slug}';
const appName = process.env.CAPACITOR_APP_NAME || '${appName.replace(/'/g, "\\'")}';
const androidScheme = process.env.CAPACITOR_ANDROID_SCHEME || 'https';

const config: CapacitorConfig = {
  appId,
  appName,
  webDir: '${webDir}',
  bundledWebRuntime: false,
  server: {
    androidScheme
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 300
    }
  }
};

export default config;
`;
}

function renderBridge(framework) {
  const bootstrapHint = FRAMEWORK_BOOTSTRAP_HINT[framework] || 'Initialize the bridge from your client bootstrap entrypoint.';

  return `// @ts-nocheck
import { Capacitor } from '@capacitor/core';

export const CAPACITOR_RUNTIME_EVENT = 'adb:capacitor-ready';

export function isNativeCapacitor() {
  return Capacitor.isNativePlatform();
}

export function getCapacitorPlatform() {
  return Capacitor.getPlatform();
}

export function initializeCapacitorBridge() {
  if (typeof window === 'undefined') {
    return { native: false, platform: 'server' };
  }

  const payload = {
    native: isNativeCapacitor(),
    platform: getCapacitorPlatform()
  };

  window.dispatchEvent(new CustomEvent(CAPACITOR_RUNTIME_EVENT, { detail: payload }));
  return payload;
}

export const CAPACITOR_BOOTSTRAP_HINT = ${JSON.stringify(bootstrapHint)};
`;
}

function renderAuthStorage() {
  return `// @ts-nocheck
import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';

const KEY = 'adb.mobile.auth';

function canUseNativePreferences() {
  return Capacitor.isNativePlatform();
}

export async function persistMobileAuthState(value) {
  const serialized = JSON.stringify(value || null);
  if (canUseNativePreferences()) {
    await Preferences.set({ key: KEY, value: serialized });
    return { driver: 'preferences' };
  }

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(KEY, serialized);
    return { driver: 'localStorage' };
  }

  return { driver: 'none' };
}

export async function loadMobileAuthState() {
  if (canUseNativePreferences()) {
    const entry = await Preferences.get({ key: KEY });
    return entry.value ? JSON.parse(entry.value) : null;
  }

  if (typeof localStorage !== 'undefined') {
    const entry = localStorage.getItem(KEY);
    return entry ? JSON.parse(entry) : null;
  }

  return null;
}

export async function clearMobileAuthState() {
  if (canUseNativePreferences()) {
    await Preferences.remove({ key: KEY });
    return { driver: 'preferences' };
  }

  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(KEY);
    return { driver: 'localStorage' };
  }

  return { driver: 'none' };
}
`;
}

function renderBuildTarget(framework) {
  const webDir = FRAMEWORK_WEB_DIR[framework] || 'dist';
  const buildCommand = FRAMEWORK_BUILD_COMMAND[framework] || 'npm run build';
  return `// @ts-nocheck
export const capacitorBuildTarget = {
  framework: ${JSON.stringify(framework === 'svelte' ? 'sveltekit' : framework)},
  webDir: ${JSON.stringify(webDir)},
  buildCommand: ${JSON.stringify(buildCommand)},
  syncCommand: 'npx cap sync'
};

export default capacitorBuildTarget;
`;
}

function renderBootstrapFile(framework) {
  if (framework === 'next') {
    return {
      path: 'app/capacitor-provider.tsx',
      content: `// @ts-nocheck
'use client';

import { useEffect } from 'react';
import { initializeCapacitorBridge } from '@/plugins/feature-capacitor/lib/mobile/capacitor-bridge';

export default function CapacitorProvider({ children }) {
  useEffect(() => {
    initializeCapacitorBridge();
  }, []);

  return children;
}
`
    };
  }

  if (framework === 'remix') {
    return {
      path: 'app/capacitor.client.tsx',
      content: `// @ts-nocheck
import { initializeCapacitorBridge } from '@/plugins/feature-capacitor/lib/mobile/capacitor-bridge';

export function bootstrapCapacitor() {
  return initializeCapacitorBridge();
}
`
    };
  }

  if (framework === 'nuxt') {
    return {
      path: 'plugins/capacitor.client.ts',
      content: `// @ts-nocheck
import { initializeCapacitorBridge } from '@/plugins/feature-capacitor/lib/mobile/capacitor-bridge';

export default defineNuxtPlugin(() => {
  initializeCapacitorBridge();
});
`
    };
  }

  if (framework === 'astro') {
    return {
      path: 'src/scripts/capacitor-bootstrap.ts',
      content: `// @ts-nocheck
import { initializeCapacitorBridge } from '@/plugins/feature-capacitor/lib/mobile/capacitor-bridge';

export function bootstrapCapacitor() {
  return initializeCapacitorBridge();
}
`
    };
  }

  return {
    path: 'src/lib/capacitor/init.ts',
    content: `// @ts-nocheck
import { initializeCapacitorBridge } from '@/plugins/feature-capacitor/lib/mobile/capacitor-bridge';

export function bootstrapCapacitor() {
  return initializeCapacitorBridge();
}
`
  };
}

function renderSyncHelper(framework) {
  return `#!/usr/bin/env node
// @ts-nocheck
import capacitorBuildTarget from '../plugins/feature-capacitor/lib/mobile/build-target.js';

console.log('Capacitor build target');
console.log(JSON.stringify(capacitorBuildTarget, null, 2));
console.log('Suggested flow:');
console.log([capacitorBuildTarget.buildCommand, capacitorBuildTarget.syncCommand].join(' && '));
console.log('Framework: ${framework === 'svelte' ? 'sveltekit' : framework}');
`;
}

function renderSetupDoc(projectName, framework) {
  const setupHint = FRAMEWORK_SETUP_HINT[framework] || 'Prepare a static/mobile-safe web output before syncing native platforms.';
  const bootstrapHint = FRAMEWORK_BOOTSTRAP_HINT[framework] || 'Initialize the bridge from your client bootstrap entrypoint.';

  return `# Capacitor Setup for ${projectName || 'Your App'}

This project uses the partial Capacitor integration contract generated by AutoDeployBase.

## What This Plugin Sets Up

- Root Capacitor shell config in \`capacitor.config.ts\`
- Runtime/mobile bridge helper in \`plugins/feature-capacitor/lib/mobile/capacitor-bridge.ts\`
- Auth storage helper in \`plugins/feature-capacitor/lib/mobile/auth-storage.ts\`
- Build target helper in \`plugins/feature-capacitor/lib/mobile/build-target.ts\`
- Framework bootstrap helper in \`${renderBootstrapFile(framework).path}\`
- Sync helper in \`scripts/capacitor-sync.mjs\`

## Framework Build Hint

${setupHint}

## Bootstrap Hint

${bootstrapHint}

## Recommended Install Commands

\`npm install @capacitor/core @capacitor/app @capacitor/preferences\`

\`npm install -D @capacitor/cli\`

Then add a native platform and sync:

\`npx cap add ios\`

\`npx cap add android\`

\`npx cap sync\`

Or inspect the generated helper:

\`node scripts/capacitor-sync.mjs\`

## Current Contract Caveats

- Build target generation is covered, but native platform sync and packaging still require app-owned deployment steps.
- Auth/session persistence helper generation is covered, but secure-storage hardening policy is still app-specific.
`;
}

function renderEnvExample(projectName) {
  return `CAPACITOR_APP_ID=dev.autodeploybase.${slugifyProjectName(projectName)}
CAPACITOR_APP_NAME=${projectName || 'AutoDeployBase App'}
CAPACITOR_ANDROID_SCHEME=https
`;
}

export async function generate(config, context) {
  const { projectPath, projectName } = context;
  const framework = getFramework(config, context);
  const supportedFrameworks = new Set(['next', 'remix', 'nuxt', 'astro', 'svelte']);

  if (!supportedFrameworks.has(framework)) {
    return {
      success: false,
      files: [],
      warnings: [`feature-capacitor currently supports Next, Remix, Nuxt, Astro, and SvelteKit. Detected framework: ${framework}.`],
      errors: [`Unsupported framework for feature-capacitor: ${framework}.`],
      instructions: ['Use a supported web framework or add a framework-specific Capacitor shell adapter first.']
    };
  }

  console.log('Generating Capacitor integration plugin...');

  const files = [
    {
      path: 'capacitor.config.ts',
      content: renderCapacitorConfig(projectName, framework)
    },
    {
      path: 'plugins/feature-capacitor/lib/mobile/capacitor-bridge.ts',
      content: renderBridge(framework)
    },
    {
      path: 'plugins/feature-capacitor/lib/mobile/auth-storage.ts',
      content: renderAuthStorage()
    },
    {
      path: 'plugins/feature-capacitor/lib/mobile/build-target.ts',
      content: renderBuildTarget(framework)
    },
    renderBootstrapFile(framework),
    {
      path: 'scripts/capacitor-sync.mjs',
      content: renderSyncHelper(framework)
    },
    {
      path: 'plugins/feature-capacitor/docs/setup.md',
      content: renderSetupDoc(projectName, framework)
    },
    {
      path: '.env.capacitor.example',
      content: renderEnvExample(projectName)
    }
  ];

  for (const entry of files) {
    const fullPath = path.join(projectPath, entry.path);
    ensureDir(fullPath);
    fs.writeFileSync(fullPath, entry.content);
  }

  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: files.map((entry) => entry.path),
    config: {
      framework,
      mode: 'partial-capacitor-shell'
    }
  });

  return {
    success: true,
    files: files.map((entry) => entry.path),
    warnings: [
      'Capacitor native platform sync and device plugin enablement still require app-owned deployment steps.'
    ],
    instructions: [
      'Install Capacitor runtime and CLI packages before syncing native platforms.',
      'Review capacitor.config.ts and confirm the generated webDir matches your production web output.',
      'Initialize the generated Capacitor bridge helper from your client bootstrap entrypoint.'
    ]
  };
}

export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'Capacitor shell integration with partial mobile bridge/auth-storage contract',
    dependencies: [],
    optionalDependencies: {
      '@capacitor/app': '^6.0.0',
      '@capacitor/cli': '^6.0.0',
      '@capacitor/core': '^6.0.0',
      '@capacitor/preferences': '^6.0.0'
    }
  };
}

export default { generate, getInfo };
