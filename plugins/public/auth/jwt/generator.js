/**
 * JWT Authentication Generator
 *
 * This generator uses file-based templates instead of code-as-strings.
 * Templates are real TypeScript/React files with full IDE support.
 *
 * Structure:
 *   jwt/
 *   ├── manifest.json
 *   ├── generator.js          # This file (orchestrator)
 *   └── templates/            # Real TypeScript/React files
 *       ├── lib/
 *       │   ├── auth.ts
 *       │   └── auth/
 *       │       ├── tokens.ts
 *       │       └── password.ts
 *       ├── middleware.ts
 *       ├── app/
 *       │   ├── auth-provider.tsx
 *       │   └── api/auth/
 *       │       ├── register/route.ts
 *       │       ├── login/route.ts
 *       │       ├── refresh/route.ts
 *       │       ├── logout/route.ts
 *       │       └── me/route.ts
 *       ├── hooks/
 *       │   └── use-auth.ts
 *       ├── prisma/
 *       │   └── schema-auth.prisma
 *       └── .env.auth.example
 */

import path from 'path';
import { fileURLToPath } from 'url';
import sdk from '../../../../core/plugin-sdk.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Plugin metadata
const PLUGIN_NAME = 'auth-jwt';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate JWT authentication files in the target project
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @param {string} context.projectPath - Target project directory
 * @param {string} context.projectName - Project name
 * @returns {Promise<Object>} Generation result
 */
export async function generate(config, context) {
  const { projectPath, projectName } = context;
  const allFiles = [];
  const warnings = [];
  const framework = sdk.detectFramework(projectPath);
  const frameworkForSdk = framework === 'sveltekit' ? 'svelte' : framework;
  const supportedFrameworks = ['next', 'remix', 'nuxt', 'sveltekit', 'astro'];

  console.log('Generating JWT Authentication plugin...');

  if (!supportedFrameworks.includes(framework)) {
    return {
      success: false,
      files: [],
      warnings: [
        `auth-jwt currently has stable templates for Next.js, Remix, Nuxt, SvelteKit, and Astro only. Detected framework: ${framework}.`
      ],
      errors: [
        `Unsupported framework for auth-jwt: ${framework}.`
      ],
      instructions: ['Use framework-native auth plugin for this target, or continue Phase 0 adapter migration.']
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
      '{{PROJECT_NAME}}': projectName || 'MyApp',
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

  // Step 2: Register API routes using framework-aware paths
  const routesResult = await sdk.registerAPIRoutesForFramework({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    framework: frameworkForSdk,
    routes: ['auth/register', 'auth/login', 'auth/refresh', 'auth/logout', 'auth/me']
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
      'lib/auth': ['getServerSession', 'requireAuth'],
      'lib/auth/tokens': [
        'generateAccessToken',
        'generateRefreshToken',
        'verifyAccessToken',
        'verifyRefreshToken',
        'generateTokenPair'
      ],
      'lib/auth/runtime-endpoints': ['getAuthApiBase', 'authEndpoint'],
      'lib/auth/password': ['hashPassword', 'verifyPassword', 'validatePasswordStrength'],
      'hooks/use-auth': ['useAuth']
    }
  });

  if (exportsResult.success) {
    allFiles.push(...exportsResult.files);
  }

  // Step 4: Register AuthProvider where adapter is ready
  if (frameworkForSdk === 'next' || frameworkForSdk === 'remix' || frameworkForSdk === 'nuxt' || frameworkForSdk === 'svelte' || frameworkForSdk === 'astro') {
    await sdk.registerProviderForFramework({
      pluginName: PLUGIN_NAME,
      projectDir: projectPath,
      framework: frameworkForSdk,
      provider: {
        name: 'AuthProvider',
        import: '@/plugins/auth-jwt/app/auth-provider',
        wrapApp: true,
        order: 10 // Auth should wrap early
      }
    });
  }

  // Step 5: Register Prisma schema (User model)
  await sdk.registerPrismaSchema({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    schemaFile: 'prisma/schema-auth.prisma',
    models: ['User']
  });

  // Step 6: Register admin menu (if admin dashboard is installed)
  await sdk.registerAdminMenu({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    menu: {
      label: 'Users',
      icon: 'Users',
      href: '/admin/users',
      order: 10
    }
  });

  // Step 7: Register settings for admin panel
  await sdk.registerSettings({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    settings: {
      category: 'Authentication',
      fields: [
        {
          key: 'JWT_ACCESS_EXPIRY',
          label: 'Access Token Expiry',
          type: 'text',
          default: '15m',
          description: 'How long access tokens are valid (e.g., 15m, 1h, 1d)'
        },
        {
          key: 'JWT_REFRESH_EXPIRY',
          label: 'Refresh Token Expiry',
          type: 'text',
          default: '7d',
          description: 'How long refresh tokens are valid (e.g., 7d, 30d)'
        },
        {
          key: 'PASSWORD_MIN_LENGTH',
          label: 'Minimum Password Length',
          type: 'number',
          default: 8,
          min: 6,
          max: 32
        },
        {
          key: 'REQUIRE_EMAIL_VERIFICATION',
          label: 'Require Email Verification',
          type: 'boolean',
          default: false,
          description: 'Users must verify email before logging in'
        }
      ]
    }
  });

  // Step 8: Track installed plugin
  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: allFiles,
    config: {
      accessTokenExpiry: config.accessTokenExpiry || '15m',
      refreshTokenExpiry: config.refreshTokenExpiry || '7d'
    }
  });

  console.log(`JWT Authentication plugin generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Configure JWT secrets in .env using .env.auth.example as reference',
      'IMPORTANT: Generate secure random secrets for production',
      'Run: openssl rand -base64 32',
      'The User model will be added to your Prisma schema',
      'Run: bunx prisma migrate dev to create the database tables',
      'Wrap your app with <AuthProvider> in layout.tsx',
      'Use useAuth() hook for client-side auth state'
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
    description: 'JWT authentication with access and refresh tokens',
    dependencies: ['jsonwebtoken', 'bcryptjs'],
    features: [
      'User registration with email/password',
      'Login with JWT tokens',
      'Automatic token refresh',
      'Secure HTTP-only cookies',
      'Password strength validation',
      'Protected route middleware',
      'React context for auth state'
    ]
  };
}

export default { generate, getInfo };
