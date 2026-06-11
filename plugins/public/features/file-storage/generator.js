/**
 * File Storage Plugin Generator
 *
 * This generator uses file-based templates instead of code-as-strings.
 * Templates are real TypeScript/React files with full IDE support.
 *
 * Structure:
 *   file-storage/
 *   ├── manifest.json
 *   ├── generator.js          # This file (orchestrator)
 *   └── templates/            # Real TypeScript/React files
 *       ├── lib/
 *       │   └── storage/
 *       │       ├── client.ts
 *       │       └── providers/
 *       │           ├── index.ts
 *       │           ├── local.ts
 *       │           └── s3.ts
 *       ├── app/
 *       │   └── api/upload/
 *       │       ├── route.ts
 *       │       ├── presign/route.ts
 *       │       └── [key]/route.ts
 *       ├── components/
 *       │   └── upload/
 *       │       ├── FileUploader.tsx
 *       │       └── ImageGallery.tsx
 *       └── .env.storage.example
 */

import path from 'path';
import { fileURLToPath } from 'url';
import sdk from '../../../../core/plugin-sdk.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Plugin metadata
const PLUGIN_NAME = 'feature-file-storage';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate file storage plugin files in the target project
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @param {string} context.projectPath - Target project directory
 * @returns {Promise<Object>} Generation result
 */
export async function generate(config, context) {
  const { projectPath } = context;
  const allFiles = [];
  const warnings = [];
  const framework = sdk.detectFramework(projectPath);
  const frameworkForSdk = framework === 'sveltekit' ? 'svelte' : framework;
  const supportedFrameworks = ['next', 'remix', 'nuxt', 'sveltekit', 'astro'];

  console.log('Generating File Storage plugin...');

  if (!supportedFrameworks.includes(framework)) {
    return {
      success: false,
      files: [],
      warnings: [
        `feature-file-storage currently has stable templates for Next.js, Remix, Nuxt, SvelteKit, and Astro only. Detected framework: ${framework}.`
      ],
      errors: [`Unsupported framework for feature-file-storage: ${framework}.`],
      instructions: ['Use framework-native storage integration for this target, or continue Phase 0 adapter migration.']
    };
  }

  // Step 1: Copy template files to isolated plugin folder
  const copyResult = await sdk.copyTemplatesForFramework({
    pluginDir: __dirname,
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    framework: frameworkForSdk,
    templatesDir: 'templates',
    replacements: {
      '__FRAMEWORK__': frameworkForSdk
    }
  });

  if (!copyResult.success) {
    throw new Error(
      `Failed to copy templates: ${copyResult.errors.map(e => e.message).join(', ')}`
    );
  }
  allFiles.push(...copyResult.files);
  warnings.push(...copyResult.warnings);

  // Step 2: Register API routes in app directory
  const routesResult = await sdk.registerAPIRoutesForFramework({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    framework: frameworkForSdk,
    routes: ['upload', 'upload/presign', 'upload/[key]']
  });

  if (routesResult.success) {
    allFiles.push(...routesResult.files);
  } else {
    warnings.push('Failed to register API routes');
  }

  // Step 3: Generate barrel exports
  const exportsResult = await sdk.generateExports({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    exports: {
      'lib/storage': [
        'uploadFile',
        'getPresignedUrl',
        'deleteFile',
        'getFileInfo',
        'listFiles',
        'verifyStorage'
      ],
      'lib/storage/runtime-endpoints': [
        'getUploadApiBase',
        'uploadEndpoint',
        'uploadKeyEndpoint',
        'uploadsPublicBase'
      ],
      'lib/storage/providers': ['getProvider', 'clearProviderCache', 'LocalProvider', 'S3Provider'],
      'components/upload': ['FileUploader', 'ImageGallery']
    }
  });

  if (exportsResult.success) {
    allFiles.push(...exportsResult.files);
  }

  // Step 4: Register admin menu (if admin dashboard is installed)
  await sdk.registerAdminMenu({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    menu: {
      label: 'Files',
      icon: 'FolderOpen',
      href: '/admin/files',
      order: 55
    }
  });

  // Step 5: Register settings for admin panel
  await sdk.registerSettings({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    settings: {
      category: 'Storage',
      fields: [
        {
          key: 'STORAGE_PROVIDER',
          label: 'Storage Provider',
          type: 'select',
          options: ['local', 's3', 'r2', 'spaces', 'b2'],
          default: 'local'
        },
        {
          key: 'MAX_FILE_SIZE',
          label: 'Max File Size (bytes)',
          type: 'number',
          default: 10485760
        },
        {
          key: 'UPLOAD_DIR',
          label: 'Local Upload Directory',
          type: 'text',
          default: './uploads',
          showIf: { STORAGE_PROVIDER: 'local' }
        },
        {
          key: 'S3_BUCKET',
          label: 'S3 Bucket Name',
          type: 'text',
          showIf: { STORAGE_PROVIDER: 's3' }
        }
      ]
    }
  });

  // Step 6: Track installed plugin
  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: allFiles,
    config: {
      provider: config.storageProvider || 'local'
    }
  });

  console.log(`File Storage plugin generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Configure your storage provider in .env using .env.storage.example as reference',
      'For local development: Use local provider (default, no config needed)',
      'For production: Set STORAGE_PROVIDER and provider-specific credentials',
      'Use FileUploader component for drag-and-drop uploads',
      'Use ImageGallery component to display uploaded images'
    ]
  };
}

/**
 * Get plugin information
 */
export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'File uploads and storage with multiple provider support',
    dependencies: [],
    optionalDependencies: {
      '@aws-sdk/client-s3': '^3.0.0',
      '@aws-sdk/s3-request-presigner': '^3.0.0'
    },
    providers: ['local', 's3', 'r2', 'spaces', 'b2']
  };
}

export default { generate, getInfo };
