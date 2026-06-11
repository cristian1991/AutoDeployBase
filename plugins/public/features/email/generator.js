/**
 * Email Plugin Generator
 *
 * This generator uses file-based templates instead of code-as-strings.
 * Templates are real TypeScript/React files with full IDE support.
 *
 * Structure:
 *   email/
 *   ├── manifest.json
 *   ├── generator.js          # This file (orchestrator)
 *   └── templates/            # Real TypeScript/React files
 *       ├── lib/
 *       │   └── email/
 *       │       ├── client.ts
 *       │       ├── templates.ts
 *       │       └── providers/
 *       │           ├── index.ts
 *       │           ├── smtp.ts
 *       │           ├── resend.ts
 *       │           ├── sendgrid.ts
 *       │           ├── mailgun.ts
 *       │           ├── ses.ts
 *       │           └── postmark.ts
 *       ├── app/
 *       │   └── api/email/send/route.ts
 *       ├── components/
 *       │   └── email/EmailComposer.tsx
 *       └── .env.email.example
 */

import path from 'path';
import { fileURLToPath } from 'url';
import sdk from '../../../../core/plugin-sdk.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Plugin metadata
const PLUGIN_NAME = 'feature-email';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate email plugin files in the target project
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

  console.log('Generating Email plugin...');

  if (!supportedFrameworks.includes(framework)) {
    return {
      success: false,
      files: [],
      warnings: [
        `feature-email currently has stable templates for Next.js, Remix, Nuxt, SvelteKit, and Astro only. Detected framework: ${framework}.`
      ],
      errors: [`Unsupported framework for feature-email: ${framework}.`],
      instructions: ['Use framework-native email integration for this target, or continue Phase 0 adapter migration.']
    };
  }

  // Step 1: Copy template files to isolated plugin folder
  const copyResult = await sdk.copyTemplatesForFramework({
    pluginDir: __dirname,
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    framework: frameworkForSdk,
    templatesDir: 'templates',
    // Replace {{PROJECT_NAME}} placeholder in templates.ts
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

  // Step 2: Register API routes in app directory
  const routesResult = await sdk.registerAPIRoutesForFramework({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    framework: frameworkForSdk,
    routes: ['email/send']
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
      'lib/email': [
        'sendEmail',
        'sendWelcomeEmail',
        'sendPasswordResetEmail',
        'sendVerificationEmail',
        'sendNotificationEmail',
        'sendInvoiceEmail',
        'verifyEmailConfig'
      ],
      'lib/email/runtime-endpoints': ['getEmailApiBase', 'emailEndpoint'],
      'lib/email/templates': ['renderTemplate', 'getAvailableTemplates'],
      'lib/email/providers': ['getProvider', 'getAvailableProviders', 'clearProviderCache'],
      'components/email': ['EmailComposer']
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
      label: 'Email',
      icon: 'Mail',
      href: '/admin/email',
      order: 50
    }
  });

  // Step 5: Register settings for admin panel
  await sdk.registerSettings({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    settings: {
      category: 'Communication',
      fields: [
        {
          key: 'EMAIL_PROVIDER',
          label: 'Email Provider',
          type: 'select',
          options: ['smtp', 'resend', 'sendgrid', 'mailgun', 'ses', 'postmark'],
          default: 'smtp'
        },
        {
          key: 'SMTP_FROM',
          label: 'Default From Address',
          type: 'email',
          required: true
        },
        {
          key: 'SMTP_HOST',
          label: 'SMTP Host',
          type: 'text',
          default: 'smtp.gmail.com',
          showIf: { EMAIL_PROVIDER: 'smtp' }
        },
        {
          key: 'SMTP_PORT',
          label: 'SMTP Port',
          type: 'number',
          default: 587,
          showIf: { EMAIL_PROVIDER: 'smtp' }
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
      provider: config.emailProvider || 'smtp'
    }
  });

  console.log(`Email plugin generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Configure your email provider in .env using .env.email.example as reference',
      'For SMTP: Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM',
      'For premium providers: Set EMAIL_PROVIDER and the provider-specific API key',
      'Import email functions from @/plugins/feature-email or @/lib/email'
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
    description: 'Transactional email with multiple provider support',
    dependencies: ['nodemailer'],
    optionalDependencies: {
      resend: '^3.0.0',
      '@sendgrid/mail': '^8.0.0',
      'mailgun.js': '^10.0.0',
      '@aws-sdk/client-ses': '^3.0.0',
      postmark: '^4.0.0',
      'form-data': '^4.0.0'
    },
    providers: ['smtp', 'resend', 'sendgrid', 'mailgun', 'ses', 'postmark'],
    templates: [
      'welcome',
      'password-reset',
      'verification',
      'notification',
      'invoice',
      'invitation'
    ]
  };
}

export default { generate, getInfo };
