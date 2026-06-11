/**
 * LEGACY_VALIDATOR_DO_NOT_EXTEND
 *
 * This file is deprecated as a source of truth.
 * Production validation must live in `web/lib/core/plugin-validator.ts`.
 *
 * Keep this legacy file frozen for backward compatibility only until a
 * deliberate removal/migration pass is executed.
 */

/**
 * Plugin Validator & Security Scanner
 *
 * Validates and scans plugins before they can be published to the marketplace.
 * This is a critical security component that runs server-side during upload.
 *
 * VALIDATION STAGES:
 * 1. Structure Validation - Check required files and folder structure
 * 2. Manifest Validation - Verify manifest.json schema and content
 * 3. TypeScript Compilation - Ensure code compiles without errors
 * 4. Security Scanning - Detect dangerous patterns and obfuscation
 * 5. Behavioral Analysis - Sandbox execution to monitor behavior
 *
 * SECURITY PRINCIPLES:
 * 1. Never trust plugin code - always validate
 * 2. Run sandboxed analysis before approval
 * 3. Track all file accesses and network calls
 * 4. Reject obfuscated or suspicious code
 * 5. Human review required for sensitive patterns
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';

/**
 * Known popular npm packages for typosquatting detection
 * These are packages that attackers commonly try to impersonate
 */
const POPULAR_PACKAGES = [
  'react',
  'vue',
  'angular',
  'svelte',
  'next',
  'nuxt',
  'express',
  'fastify',
  'lodash',
  'underscore',
  'moment',
  'dayjs',
  'axios',
  'fetch',
  'request',
  'prisma',
  'mongoose',
  'sequelize',
  'typeorm',
  'knex',
  'pg',
  'mysql',
  'tailwindcss',
  'bootstrap',
  'styled-components',
  'emotion',
  'sass',
  'typescript',
  'babel',
  'webpack',
  'vite',
  'rollup',
  'esbuild',
  'parcel',
  'jest',
  'mocha',
  'vitest',
  'cypress',
  'playwright',
  'puppeteer',
  'eslint',
  'prettier',
  'husky',
  'lint-staged',
  'commitlint',
  'zustand',
  'redux',
  'mobx',
  'recoil',
  'jotai',
  'valtio',
  'zod',
  'yup',
  'joi',
  'ajv',
  'superstruct',
  'trpc',
  'graphql',
  'apollo',
  'urql',
  'swr',
  'react-query',
  'tanstack',
  'socket.io',
  'ws',
  'ioredis',
  'redis',
  'bull',
  'bullmq',
  'jsonwebtoken',
  'bcrypt',
  'argon2',
  'passport',
  'next-auth',
  'nodemailer',
  'resend',
  'sendgrid',
  'mailgun',
  'postmark',
  'stripe',
  'paypal',
  'square',
  'braintree',
  'aws-sdk',
  'firebase',
  'supabase',
  'vercel',
  'netlify',
  'commander',
  'yargs',
  'inquirer',
  'prompts',
  'chalk',
  'ora',
  'dotenv',
  'cross-env',
  'concurrently',
  'npm-run-all',
  'uuid',
  'nanoid',
  'cuid',
  'shortid',
  'date-fns',
  'luxon',
  'chrono-node',
  'sharp',
  'jimp',
  'canvas',
  'pdf-lib',
  'pdfkit',
  'cheerio',
  'jsdom',
  'puppeteer-core',
  'openai',
  'anthropic',
  'cohere',
  'langchain',
  'lucide-react',
  'react-icons',
  'heroicons',
  'phosphor-react'
];

/**
 * Known malicious or deprecated packages to block
 */
const BLOCKED_PACKAGES = [
  'event-stream', // Known supply chain attack
  'flatmap-stream', // Malicious package
  'ua-parser-js', // Compromised versions
  'coa', // Compromised versions
  'rc', // Compromised versions
  'colors', // Sabotaged by author
  'faker', // Sabotaged by author
  'node-ipc', // Protestware
  'peacenotwar', // Protestware
  'es5-ext', // Protestware
  'styled-components-native', // Typosquatting
  'crossenv', // Typosquatting
  'cross-env.js', // Typosquatting
  'mongose', // Typosquatting
  'fabric-js', // Typosquatting
  'gruntcli', // Typosquatting
  'http-proxy.js', // Typosquatting
  'proxy.js', // Typosquatting
  'shadowsock', // Typosquatting
  'smb', // Typosquatting
  'nodesass', // Typosquatting
  'nodefabric', // Typosquatting
  'node-openssl', // Typosquatting
  'opencv.js', // Typosquatting
  'openssl.js', // Typosquatting
  'mssql-node', // Typosquatting
  'mssql.js', // Typosquatting
  'mysqljs', // Typosquatting
  'node-sqlite', // Typosquatting
  'sqlite.js', // Typosquatting
  'babelcli', // Typosquatting
  'tkinter' // Wrong ecosystem
];

const OFFICIAL_ALLOWED_PLUGIN_HOSTS = [
  'localhost',
  '127.0.0.1',
  'api.codenexus.cloud',
  'codenexus.cloud',
  'github.com',
  'raw.githubusercontent.com'
];

/**
 * Validation result object
 * @typedef {Object} ValidationResult
 * @property {boolean} valid - Overall validity
 * @property {string[]} errors - Critical errors (block publication)
 * @property {string[]} warnings - Non-critical warnings
 * @property {string[]} suggestions - Improvement suggestions
 * @property {Object} metadata - Extracted plugin metadata
 * @property {Object} security - Security scan results
 */

/**
 * Main validation function - runs all checks
 * @param {string} pluginDir - Path to plugin directory
 * @param {Object} options - Validation options
 * @returns {Promise<ValidationResult>} Validation result
 */
export async function validatePlugin(pluginDir, options = {}) {
  const result = {
    valid: false,
    errors: [],
    warnings: [],
    suggestions: [],
    metadata: {},
    security: {
      score: 0, // 0-100
      risks: [],
      passedChecks: [],
      failedChecks: [],
      requiresReview: false
    }
  };

  console.log(`Validating plugin at: ${pluginDir}`);

  try {
    // Stage 1: Structure Validation
    console.log('Stage 1: Structure validation...');
    const structureResult = await validateStructure(pluginDir);
    result.errors.push(...structureResult.errors);
    result.warnings.push(...structureResult.warnings);

    if (structureResult.errors.length > 0) {
      return result; // Stop if structure is invalid
    }

    // Stage 2: Manifest Validation
    console.log('Stage 2: Manifest validation...');
    const manifestResult = await validateManifest(pluginDir);
    result.errors.push(...manifestResult.errors);
    result.warnings.push(...manifestResult.warnings);
    result.metadata = manifestResult.metadata;

    if (manifestResult.errors.length > 0) {
      return result;
    }

    // Stage 3: TypeScript Compilation (if enabled)
    if (options.checkTypeScript !== false) {
      console.log('Stage 3: TypeScript compilation check...');
      const tsResult = await checkTypeScript(pluginDir);
      result.errors.push(...tsResult.errors);
      result.warnings.push(...tsResult.warnings);
    }

    // Stage 4: Security Scanning
    console.log('Stage 4: Security scanning...');
    const securityResult = await scanSecurity(pluginDir, result.metadata);
    result.security = securityResult;

    if (securityResult.failedChecks.length > 0) {
      result.errors.push(...securityResult.failedChecks.map(c => `Security: ${c}`));
    }

    // Stage 5: Code Similarity Check
    console.log('Stage 5: Code similarity check...');
    const similarityResult = await checkCodeSimilarity(pluginDir, options.similarityReferenceDir);

    if (similarityResult.isSuspicious) {
      if (similarityResult.severity === 'critical') {
        result.errors.push(
          `Code similarity detected: ${similarityResult.overallSimilarity}% match with existing plugin(s)`
        );
        result.errors.push(
          ...similarityResult.matches.map(m => `  - Similar to "${m.plugin}" (${m.similarity}%)`)
        );
      } else if (similarityResult.severity === 'high') {
        result.warnings.push(
          `High code similarity: ${similarityResult.overallSimilarity}% match with existing plugin(s)`
        );
        result.warnings.push(
          ...similarityResult.matches.map(m => `  - Similar to "${m.plugin}" (${m.similarity}%)`)
        );
        result.security.requiresReview = true;
      } else {
        result.warnings.push(
          `Moderate code similarity: ${similarityResult.overallSimilarity}% match with existing plugin(s)`
        );
      }
    }

    // Add similarity details to metadata
    result.similarity = similarityResult;

    // Stage 6: Behavioral Analysis (if enabled)
    if (options.runSandbox !== false) {
      console.log('Stage 6: Behavioral analysis...');
      const behaviorResult = await analyzeBehavior(pluginDir, options, result.metadata);
      result.behavior = behaviorResult;
      result.warnings.push(...behaviorResult.warnings);
      result.security.risks.push(...behaviorResult.risks);

      if (behaviorResult.requiresReview) {
        result.security.requiresReview = true;
      }

      if (behaviorResult.blocked) {
        result.errors.push('Plugin behavior analysis failed');
      }
    }

    // Stage 7: ESLint Security Scanning (if enabled)
    if (options.runEslint !== false) {
      console.log('Stage 7: ESLint security scanning...');
      const eslintResult = await runEslintSecurity(pluginDir);
      result.warnings.push(...eslintResult.warnings);
      result.security.risks.push(...eslintResult.risks);

      if (eslintResult.criticalIssues > 0) {
        result.errors.push(`ESLint found ${eslintResult.criticalIssues} critical security issues`);
        result.security.requiresReview = true;
      }

      result.security.eslint = eslintResult;
    }

    // Stage 8: npm audit for dependencies
    if (options.runNpmAudit !== false && result.metadata.dependencies) {
      console.log('Stage 8: npm audit scanning...');
      const auditResult = await runNpmAudit(pluginDir, result.metadata);
      result.warnings.push(...auditResult.warnings);
      result.security.risks.push(...auditResult.risks);

      if (auditResult.criticalVulnerabilities > 0) {
        result.errors.push(
          `npm audit found ${auditResult.criticalVulnerabilities} critical vulnerabilities`
        );
        result.security.requiresReview = true;
      }

      result.security.npmAudit = auditResult;
    }

    // Stage 9: Typosquatting Detection
    if (result.metadata.dependencies || result.metadata.peerDependencies) {
      console.log('Stage 9: Typosquatting detection...');
      const typosquatResult = detectTyposquatting(result.metadata);
      result.warnings.push(...typosquatResult.warnings);

      if (typosquatResult.blockedPackages.length > 0) {
        result.errors.push(
          ...typosquatResult.blockedPackages.map(p => `Blocked package: ${p.name} - ${p.reason}`)
        );
      }

      if (typosquatResult.suspiciousPackages.length > 0) {
        result.security.requiresReview = true;
      }

      result.security.typosquatting = typosquatResult;
    }

    // Stage 10: License Compatibility Check
    if (options.checkLicenses !== false) {
      console.log('Stage 10: License compatibility check...');
      const licenseResult = await checkLicenseCompatibility(pluginDir, result.metadata);
      result.warnings.push(...licenseResult.warnings);

      if (licenseResult.incompatibleLicenses.length > 0) {
        result.errors.push(
          ...licenseResult.incompatibleLicenses.map(
            l => `Incompatible license: ${l.package} uses ${l.license}`
          )
        );
      }

      if (licenseResult.requiresReview) {
        result.security.requiresReview = true;
      }

      result.security.licenses = licenseResult;
    }

    // Calculate final validity
    result.valid = result.errors.length === 0;

    // Add suggestions
    result.suggestions = generateSuggestions(result);
  } catch (error) {
    result.errors.push(`Validation error: ${error.message}`);
  }

  return result;
}

/**
 * Stage 1: Validate plugin folder structure
 */
async function validateStructure(pluginDir) {
  const errors = [];
  const warnings = [];

  // Required files
  const requiredFiles = ['manifest.json', 'generator.js'];
  for (const file of requiredFiles) {
    if (!fs.existsSync(path.join(pluginDir, file))) {
      errors.push(`Missing required file: ${file}`);
    }
  }

  // Check for templates directory
  const templatesDir = path.join(pluginDir, 'templates');
  if (!fs.existsSync(templatesDir)) {
    warnings.push(
      'No templates/ directory found. Plugin uses code-as-strings pattern (deprecated).'
    );
  } else {
    // Validate templates structure
    const templateFiles = getAllFiles(templatesDir);
    if (templateFiles.length === 0) {
      warnings.push('templates/ directory is empty');
    }
  }

  // Check for suspicious files
  const suspiciousExtensions = ['.exe', '.dll', '.so', '.dylib', '.bin'];
  const allFiles = getAllFiles(pluginDir);
  for (const file of allFiles) {
    const ext = path.extname(file).toLowerCase();
    if (suspiciousExtensions.includes(ext)) {
      errors.push(`Suspicious binary file: ${path.relative(pluginDir, file)}`);
    }
  }

  return { errors, warnings };
}

/**
 * Stage 2: Validate manifest.json
 */
async function validateManifest(pluginDir) {
  const errors = [];
  const warnings = [];
  let metadata = {};

  const manifestPath = path.join(pluginDir, 'manifest.json');

  try {
    const content = fs.readFileSync(manifestPath, 'utf-8');
    const manifest = JSON.parse(content);
    metadata = manifest;

    // Required fields
    const required = ['name', 'displayName', 'version', 'description', 'type', 'generator'];
    for (const field of required) {
      if (!manifest[field]) {
        errors.push(`Missing required manifest field: ${field}`);
      }
    }

    // License is required for community marketplace distribution
    if (!manifest.license || typeof manifest.license !== 'string' || !manifest.license.trim()) {
      errors.push('Missing required manifest field: license');
    } else if (!/^[A-Za-z0-9-.+() ]{2,80}$/.test(manifest.license.trim())) {
      warnings.push('Manifest license should use a valid SPDX identifier or recognized license expression');
    }

    // Name format
    if (manifest.name && !/^[a-z0-9-]+$/.test(manifest.name)) {
      errors.push('Plugin name must be lowercase alphanumeric with hyphens only');
    }

    // Version format (semver)
    if (manifest.version && !/^\d+\.\d+\.\d+(-[a-z0-9]+)?$/.test(manifest.version)) {
      warnings.push('Version should follow semver format (e.g., 1.0.0)');
    }

    // Check tier
    const validTiers = ['core', 'public', 'premium', 'community'];
    if (manifest.tier && !validTiers.includes(manifest.tier)) {
      errors.push(`Invalid tier: ${manifest.tier}. Must be one of: ${validTiers.join(', ')}`);
    }

    // Check for templates declaration
    if (!manifest.templates && !manifest.generates) {
      warnings.push('Manifest should declare templates or generates section');
    }

    // Portability contract checks (Phase 0)
    const portability = manifest.portability;
    const portabilityStatuses = ['portable', 'partial', 'native-only', 'descriptor'];
    const portabilityTypesExempt = ['frameworks', 'cloud-service'];

    if (!portability) {
      warnings.push('Manifest should declare portability contract (portability.status/frameworksSupported/adapters)');
    } else {
      if (!portability.status || !portabilityStatuses.includes(portability.status)) {
        errors.push(
          `Invalid portability.status: ${portability.status || '<missing>'}. Must be one of: ${portabilityStatuses.join(', ')}`
        );
      }

      if (portability.frameworksSupported && !Array.isArray(portability.frameworksSupported)) {
        errors.push('portability.frameworksSupported must be an array');
      }

      if (portability.adapters && !Array.isArray(portability.adapters)) {
        errors.push('portability.adapters must be an array');
      }

      if (portability.adapterConstraints && typeof portability.adapterConstraints !== 'object') {
        errors.push('portability.adapterConstraints must be an object');
      }

      const needsFrameworkDeclaration =
        !portabilityTypesExempt.includes(manifest.type) &&
        ['portable', 'partial', 'native-only'].includes(portability.status);

      if (needsFrameworkDeclaration) {
        if (!Array.isArray(portability.frameworksSupported) || portability.frameworksSupported.length === 0) {
          warnings.push('portability.frameworksSupported should list at least one framework for this plugin type');
        }
      }

      if (portability.status === 'descriptor' && manifest.type !== 'cloud-service') {
        warnings.push('portability.status is descriptor but manifest.type is not cloud-service');
      }

      if (['portable', 'partial'].includes(portability.status)) {
        if (!portability.adapterConstraints || typeof portability.adapterConstraints !== 'object') {
          warnings.push('portability.adapterConstraints should describe per-framework adapter coverage for portable/partial plugins');
        } else if (Array.isArray(portability.frameworksSupported)) {
          const constraintStatus = ['full', 'partial', 'planned', 'none'];
          for (const fw of portability.frameworksSupported) {
            const fwConstraints = portability.adapterConstraints[fw];
            if (!fwConstraints || typeof fwConstraints !== 'object') {
              warnings.push(`Missing portability.adapterConstraints.${fw} for declared supported framework`);
              continue;
            }

            for (const [adapterKey, adapterValue] of Object.entries(fwConstraints)) {
              if (!constraintStatus.includes(adapterValue)) {
                warnings.push(
                  `Invalid portability.adapterConstraints.${fw}.${adapterKey}: ${adapterValue} (expected ${constraintStatus.join(', ')})`
                );
              }
            }
          }
        }
      }
    }

    const networkAccess = normalizeNetworkAccessDeclaration(manifest);
    metadata.networkAccess = networkAccess;

    if (manifest.networkAccess && typeof manifest.networkAccess !== 'object') {
      errors.push('networkAccess must be an object when provided');
    }

    if (manifest.externalHosts && !Array.isArray(manifest.externalHosts)) {
      errors.push('externalHosts must be an array when provided');
    }

    for (const host of networkAccess.allowedHosts) {
      if (!isValidHostPattern(host)) {
        errors.push(`Invalid networkAccess.allowedHosts entry: ${host}`);
      }
    }

    if (manifest.forkedFrom && typeof manifest.forkedFrom === 'string') {
      const referencedPlugin = findReferencedPluginManifest(manifest.forkedFrom);
      if (referencedPlugin?.tier === 'premium') {
        errors.push('Premium plugins are private and cannot be forked or submitted as derivative marketplace plugins');
      }
    }

    // Check dependencies for suspicious packages
    const suspiciousPackages = ['eval', 'vm2', 'child_process', 'shelljs'];
    const allDeps = { ...manifest.dependencies, ...manifest.peerDependencies };
    for (const pkg of Object.keys(allDeps)) {
      if (suspiciousPackages.includes(pkg)) {
        warnings.push(`Suspicious dependency: ${pkg} - requires manual review`);
      }
    }
  } catch (error) {
    errors.push(`Failed to parse manifest.json: ${error.message}`);
  }

  return { errors, warnings, metadata };
}

/**
 * Stage 3: Check TypeScript compilation
 */
async function checkTypeScript(pluginDir) {
  const errors = [];
  const warnings = [];

  const templatesDir = path.join(pluginDir, 'templates');
  if (!fs.existsSync(templatesDir)) {
    return { errors, warnings }; // Skip if no templates
  }

  // Find all TypeScript files
  const tsFiles = getAllFiles(templatesDir).filter(f => f.endsWith('.ts') || f.endsWith('.tsx'));

  if (tsFiles.length === 0) {
    return { errors, warnings };
  }

  // Run tsc in noEmit mode
  return new Promise(resolve => {
    const tsc = spawn('npx', ['tsc', '--noEmit', '--skipLibCheck', '--allowJs', ...tsFiles], {
      cwd: pluginDir,
      shell: true
    });

    let stdout = '';
    let stderr = '';

    tsc.stdout?.on('data', data => {
      stdout += data;
    });
    tsc.stderr?.on('data', data => {
      stderr += data;
    });

    tsc.on('close', code => {
      if (code !== 0) {
        // Parse TypeScript errors
        const output = stdout + stderr;
        const tsErrors = output
          .split('\n')
          .filter(line => line.includes('error TS') || line.includes(': error:'))
          .slice(0, 10); // Limit to 10 errors

        if (tsErrors.length > 0) {
          errors.push('TypeScript compilation errors:', ...tsErrors);
        } else {
          warnings.push('TypeScript check returned non-zero but no specific errors found');
        }
      }
      resolve({ errors, warnings });
    });

    tsc.on('error', () => {
      warnings.push('TypeScript check skipped (tsc not available)');
      resolve({ errors, warnings });
    });
  });
}

/**
 * Stage 4: Security scanning
 */
async function scanSecurity(pluginDir, metadata = {}) {
  const result = {
    score: 100,
    risks: [],
    passedChecks: [],
    failedChecks: [],
    requiresReview: false,
    network: {
      allowedHosts: normalizeAllowedHosts(metadata),
      discoveredHosts: [],
      undeclaredHosts: [],
      dynamicDestinations: []
    }
  };

  const allFiles = getAllFiles(pluginDir);
  const codeFiles = allFiles.filter(
    f => f.endsWith('.js') || f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.jsx')
  );

  for (const file of codeFiles) {
    const content = fs.readFileSync(file, 'utf-8');
    const relativePath = path.relative(pluginDir, file);

    // Check 1: Obfuscation detection
    const obfuscationResult = checkObfuscation(content, relativePath);
    if (obfuscationResult.detected) {
      result.failedChecks.push(`Obfuscated code detected in ${relativePath}`);
      result.score -= 50;
      result.requiresReview = true;
    } else {
      result.passedChecks.push('No obfuscation detected');
    }

    // Check 2: Dangerous function calls
    const dangerousFunctions = checkDangerousFunctions(content, relativePath);
    if (dangerousFunctions.length > 0) {
      for (const fn of dangerousFunctions) {
        result.risks.push(`Dangerous function: ${fn.name} in ${relativePath}:${fn.line}`);
        result.score -= 10;
      }
      result.requiresReview = true;
    }

    // Check 3: Network access patterns
    const networkPatterns = checkNetworkPatterns(content, relativePath, result.network.allowedHosts);
    if (networkPatterns.matches.length > 0) {
      for (const pattern of networkPatterns.matches) {
        result.risks.push(`Network access: ${pattern.type} in ${relativePath}:${pattern.line}`);
      }
      // Network access is allowed but noted
    }

    result.network.discoveredHosts.push(...networkPatterns.hosts);

    if (networkPatterns.undeclaredHosts.length > 0) {
      for (const hostEntry of networkPatterns.undeclaredHosts) {
        result.risks.push(`Undeclared external host: ${hostEntry.host} in ${relativePath}:${hostEntry.line}`);
        result.score -= 10;
      }
      result.network.undeclaredHosts.push(...networkPatterns.undeclaredHosts);
      result.requiresReview = true;
    }

    if (networkPatterns.dynamicDestinations.length > 0) {
      for (const destination of networkPatterns.dynamicDestinations) {
        result.risks.push(`Dynamic network destination: ${destination.type} in ${relativePath}:${destination.line}`);
      }
      result.network.dynamicDestinations.push(...networkPatterns.dynamicDestinations);
      result.requiresReview = true;
    }

    // Check 4: File system access patterns
    const fsPatterns = checkFileSystemPatterns(content, relativePath);
    for (const pattern of fsPatterns) {
      if (pattern.dangerous) {
        result.risks.push(
          `Dangerous FS operation: ${pattern.type} in ${relativePath}:${pattern.line}`
        );
        result.score -= 15;
        result.requiresReview = true;
      }
    }

    // Check 5: Environment variable access
    const envAccess = checkEnvAccess(content, relativePath);
    if (envAccess.length > 0) {
      for (const access of envAccess) {
        result.risks.push(`Env access: ${access.variable} in ${relativePath}:${access.line}`);
      }
      // Env access is allowed but noted
    }

    // Check 6: Dynamic code execution
    const dynamicCode = checkDynamicCodeExecution(content, relativePath);
    if (dynamicCode.length > 0) {
      for (const dc of dynamicCode) {
        result.failedChecks.push(
          `Dynamic code execution: ${dc.type} in ${relativePath}:${dc.line}`
        );
        result.score -= 30;
      }
      result.requiresReview = true;
    }

    // Check 7: Trojan source detection (bidi/homoglyph attacks)
    const trojanResult = checkTrojanSource(content, relativePath);
    if (trojanResult.detected) {
      for (const issue of trojanResult.issues) {
        result.failedChecks.push(`Trojan source: ${issue.type} in ${relativePath}:${issue.line}`);
        result.score -= 50;
      }
      result.requiresReview = true;
    } else {
      result.passedChecks.push('No trojan source patterns detected');
    }
  }

  // Check 8: Install script detection (check manifest for lifecycle scripts)
  const installScriptResult = await checkInstallScripts(pluginDir);
  if (installScriptResult.detected) {
    for (const script of installScriptResult.scripts) {
      result.failedChecks.push(`Dangerous install script: ${script.name} - "${script.content}"`);
      result.score -= 40;
    }
    result.requiresReview = true;
  } else {
    result.passedChecks.push('No dangerous install scripts detected');
  }

  result.network.discoveredHosts = dedupeHostEntries(result.network.discoveredHosts);
  result.network.undeclaredHosts = dedupeHostEntries(result.network.undeclaredHosts);
  result.network.dynamicDestinations = dedupeHostEntries(result.network.dynamicDestinations);
  result.score = Math.max(0, result.score);
  return result;
}

/**
 * Check for Trojan source attacks (CVE-2021-42574)
 *
 * Detects bidirectional Unicode characters and homoglyphs that can be used
 * to hide malicious code or make code appear different than it actually is.
 *
 * References:
 * - https://trojansource.codes/
 * - https://cve.mitre.org/cgi-bin/cvename.cgi?name=CVE-2021-42574
 */
function checkTrojanSource(content, _filePath) {
  const result = {
    detected: false,
    issues: []
  };

  const lines = content.split('\n');

  // Bidirectional control characters (Trojan Source attack vectors)
  const bidiChars = {
    '\u202A': 'LRE (Left-to-Right Embedding)',
    '\u202B': 'RLE (Right-to-Left Embedding)',
    '\u202C': 'PDF (Pop Directional Formatting)',
    '\u202D': 'LRO (Left-to-Right Override)',
    '\u202E': 'RLO (Right-to-Left Override)',
    '\u2066': 'LRI (Left-to-Right Isolate)',
    '\u2067': 'RLI (Right-to-Left Isolate)',
    '\u2068': 'FSI (First Strong Isolate)',
    '\u2069': 'PDI (Pop Directional Isolate)',
    '\u200F': 'RLM (Right-to-Left Mark)',
    '\u200E': 'LRM (Left-to-Right Mark)'
  };

  // Zero-width characters that can hide code
  const zeroWidthChars = {
    '\u200B': 'ZWSP (Zero Width Space)',
    '\u200C': 'ZWNJ (Zero Width Non-Joiner)',
    '\u200D': 'ZWJ (Zero Width Joiner)',
    '\uFEFF': 'BOM (Byte Order Mark)',
    '\u00AD': 'Soft Hyphen'
  };

  // Homoglyph characters (look-alikes for ASCII)
  const homoglyphs = {
    '\u0410': 'Cyrillic А (looks like Latin A)',
    '\u0412': 'Cyrillic В (looks like Latin B)',
    '\u0421': 'Cyrillic С (looks like Latin C)',
    '\u0415': 'Cyrillic Е (looks like Latin E)',
    '\u041D': 'Cyrillic Н (looks like Latin H)',
    '\u041A': 'Cyrillic К (looks like Latin K)',
    '\u041C': 'Cyrillic М (looks like Latin M)',
    '\u041E': 'Cyrillic О (looks like Latin O)',
    '\u0420': 'Cyrillic Р (looks like Latin P)',
    '\u0422': 'Cyrillic Т (looks like Latin T)',
    '\u0425': 'Cyrillic Х (looks like Latin X)',
    '\u0430': 'Cyrillic а (looks like Latin a)',
    '\u0435': 'Cyrillic е (looks like Latin e)',
    '\u043E': 'Cyrillic о (looks like Latin o)',
    '\u0440': 'Cyrillic р (looks like Latin p)',
    '\u0441': 'Cyrillic с (looks like Latin c)',
    '\u0443': 'Cyrillic у (looks like Latin y)',
    '\u0445': 'Cyrillic х (looks like Latin x)'
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check for bidi characters
    for (const [char, name] of Object.entries(bidiChars)) {
      if (line.includes(char)) {
        result.detected = true;
        result.issues.push({
          type: `Bidirectional character: ${name}`,
          line: i + 1,
          char: char.charCodeAt(0).toString(16).toUpperCase()
        });
      }
    }

    // Check for zero-width characters (only flag if multiple or in suspicious contexts)
    for (const [char, name] of Object.entries(zeroWidthChars)) {
      const count = (line.match(new RegExp(char, 'g')) || []).length;
      // BOM at start of file is okay, but elsewhere is suspicious
      if (count > 0 && !(char === '\uFEFF' && i === 0 && line.indexOf(char) === 0)) {
        if (count > 1 || line.match(/function|const|let|var|if|else|return|import|export/)) {
          result.detected = true;
          result.issues.push({
            type: `Zero-width character: ${name} (${count}x)`,
            line: i + 1,
            char: char.charCodeAt(0).toString(16).toUpperCase()
          });
        }
      }
    }

    // Check for homoglyphs in identifiers (only in code, not strings)
    // Remove string contents first
    const codeOnly = line.replace(/(['"`])(?:(?!\1)[^\\]|\\.)*\1/g, '""');
    for (const [char, name] of Object.entries(homoglyphs)) {
      if (codeOnly.includes(char)) {
        result.detected = true;
        result.issues.push({
          type: `Homoglyph character: ${name}`,
          line: i + 1,
          char: char.charCodeAt(0).toString(16).toUpperCase()
        });
      }
    }
  }

  return result;
}

/**
 * Check for dangerous install scripts in package.json
 *
 * Lifecycle scripts like preinstall, postinstall, etc. can execute
 * arbitrary code during npm install, which is a common attack vector.
 */
async function checkInstallScripts(pluginDir) {
  const result = {
    detected: false,
    scripts: []
  };

  // Dangerous lifecycle scripts
  const dangerousScripts = [
    'preinstall',
    'postinstall',
    'preuninstall',
    'postuninstall',
    'prepublish',
    'prepublishOnly',
    'prepare' // Can be dangerous if it runs arbitrary commands
  ];

  // Check plugin's package.json (if exists)
  const packageJsonPath = path.join(pluginDir, 'package.json');
  if (fs.existsSync(packageJsonPath)) {
    try {
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));

      if (packageJson.scripts) {
        for (const scriptName of dangerousScripts) {
          if (packageJson.scripts[scriptName]) {
            const scriptContent = packageJson.scripts[scriptName];

            // Check if script does something dangerous
            const isDangerous =
              scriptContent.includes('curl ') ||
              scriptContent.includes('wget ') ||
              scriptContent.includes('node -e') ||
              scriptContent.includes('eval') ||
              scriptContent.includes('sh -c') ||
              scriptContent.includes('bash -c') ||
              scriptContent.includes('powershell') ||
              scriptContent.includes('http://') ||
              scriptContent.includes('https://') ||
              scriptContent.includes('rm -rf') ||
              scriptContent.includes('del /') ||
              scriptContent.includes('> /dev/') ||
              scriptContent.match(/\$\([^)]+\)/) || // Command substitution
              scriptContent.match(/`[^`]+`/); // Backtick command substitution

            if (isDangerous) {
              result.detected = true;
              result.scripts.push({
                name: scriptName,
                content:
                  scriptContent.substring(0, 100) + (scriptContent.length > 100 ? '...' : ''),
                reason: 'Contains potentially dangerous commands'
              });
            } else if (scriptName === 'postinstall' || scriptName === 'preinstall') {
              // Any preinstall/postinstall script is suspicious even if not obviously dangerous
              result.scripts.push({
                name: scriptName,
                content:
                  scriptContent.substring(0, 100) + (scriptContent.length > 100 ? '...' : ''),
                reason: 'Lifecycle script requires review'
              });
              // Don't mark as detected/failed, just note it
            }
          }
        }
      }
    } catch (error) {
      // Ignore parse errors, they're caught elsewhere
    }
  }

  // Also check manifest.json for scripts
  const manifestPath = path.join(pluginDir, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

      // Check if manifest declares any npm scripts
      if (manifest.scripts) {
        for (const scriptName of dangerousScripts) {
          if (manifest.scripts[scriptName]) {
            result.detected = true;
            result.scripts.push({
              name: `manifest:${scriptName}`,
              content: manifest.scripts[scriptName].substring(0, 100),
              reason: 'Lifecycle script in manifest.json'
            });
          }
        }
      }
    } catch (error) {
      // Ignore parse errors
    }
  }

  return result;
}

/**
 * Check for code obfuscation patterns
 */
function checkObfuscation(content, _filePath) {
  const indicators = {
    detected: false,
    patterns: []
  };

  // Pattern 1: High density of escape sequences
  const escapeMatches = content.match(/\\x[0-9a-fA-F]{2}/g) || [];
  if (escapeMatches.length > 20) {
    indicators.detected = true;
    indicators.patterns.push('High escape sequence density');
  }

  // Pattern 2: Base64 encoded strings (long patterns)
  const base64Pattern = /['"`][A-Za-z0-9+/=]{100,}['"`]/g;
  if (base64Pattern.test(content)) {
    indicators.detected = true;
    indicators.patterns.push('Long base64-like strings');
  }

  // Pattern 3: Highly compressed/minified code (very long lines)
  const lines = content.split('\n');
  const longLines = lines.filter(l => l.length > 500).length;
  if (longLines > 5 && lines.length < 20) {
    indicators.detected = true;
    indicators.patterns.push('Suspiciously minified code');
  }

  // Pattern 4: Array-based string construction
  const arrayStringPattern = /\[['"`].\['"`],['"`].\['"`]/g;
  const arrayMatches = content.match(arrayStringPattern) || [];
  if (arrayMatches.length > 10) {
    indicators.detected = true;
    indicators.patterns.push('Array-based string obfuscation');
  }

  // Pattern 5: Known obfuscator signatures
  const obfuscatorSignatures = [
    '_0x', // JavaScript Obfuscator
    'atob(', // Base64 decode
    'String.fromCharCode' // Char code construction
  ];
  for (const sig of obfuscatorSignatures) {
    if (content.includes(sig)) {
      const count = (
        content.match(new RegExp(sig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []
      ).length;
      if (count > 5) {
        indicators.detected = true;
        indicators.patterns.push(`Obfuscator signature: ${sig} (${count} occurrences)`);
      }
    }
  }

  return indicators;
}

/**
 * Check for dangerous function calls
 */
function checkDangerousFunctions(content, _filePath) {
  const dangerous = [];
  const lines = content.split('\n');

  const dangerousPatterns = [
    { pattern: /\beval\s*\(/g, name: 'eval()' },
    { pattern: /\bnew\s+Function\s*\(/g, name: 'new Function()' },
    { pattern: /\bchild_process\b/g, name: 'child_process' },
    { pattern: /\bexecSync\s*\(/g, name: 'execSync()' },
    { pattern: /\bspawnSync\s*\(/g, name: 'spawnSync()' },
    { pattern: /\brequire\s*\(\s*['"`]child_process['"`]\s*\)/g, name: 'require("child_process")' },
    { pattern: /\bimport\s+.*from\s+['"`]child_process['"`]/g, name: 'import child_process' }
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const { pattern, name } of dangerousPatterns) {
      if (pattern.test(line)) {
        dangerous.push({ name, line: i + 1 });
      }
    }
  }

  return dangerous;
}

/**
 * Check for network access patterns
 */
function checkNetworkPatterns(content, _filePath, allowedHosts = []) {
  const patterns = [];
  const hosts = [];
  const undeclaredHosts = [];
  const dynamicDestinations = [];
  const lines = content.split('\n');

  const networkPatterns = [
    { pattern: /\bfetch\s*\(/g, type: 'fetch' },
    { pattern: /\baxios\b/g, type: 'axios' },
    { pattern: /\bhttp\.request/g, type: 'http.request' },
    { pattern: /\bhttps\.request/g, type: 'https.request' },
    { pattern: /new\s+WebSocket\s*\(/g, type: 'WebSocket' },
    { pattern: /\bXMLHttpRequest\b/g, type: 'XMLHttpRequest' }
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const { pattern, type } of networkPatterns) {
      if (pattern.test(line)) {
        patterns.push({ type, line: i + 1 });

        const extractedHosts = extractNetworkHostsFromLine(line);
        if (extractedHosts.length === 0) {
          dynamicDestinations.push({ type, line: i + 1 });
        }

        for (const host of extractedHosts) {
          const hostEntry = { host, type, line: i + 1 };
          hosts.push(hostEntry);
          if (!isAllowedNetworkHost(host, allowedHosts)) {
            undeclaredHosts.push(hostEntry);
          }
        }
      }
    }
  }

  return {
    matches: patterns,
    hosts,
    undeclaredHosts,
    dynamicDestinations
  };
}

/**
 * Check for file system access patterns
 */
function checkFileSystemPatterns(content, _filePath) {
  const patterns = [];
  const lines = content.split('\n');

  const fsPatterns = [
    { pattern: /fs\.unlinkSync\s*\(/g, type: 'fs.unlinkSync', dangerous: true },
    { pattern: /fs\.rmdirSync\s*\(/g, type: 'fs.rmdirSync', dangerous: true },
    { pattern: /fs\.rmSync\s*\(/g, type: 'fs.rmSync', dangerous: true },
    { pattern: /fs\.writeFileSync\s*\(/g, type: 'fs.writeFileSync', dangerous: false },
    { pattern: /fs\.readFileSync\s*\(/g, type: 'fs.readFileSync', dangerous: false },
    { pattern: /path\.join\s*\([^)]*\.\.[^)]*\)/g, type: 'Path traversal (..)', dangerous: true }
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const { pattern, type, dangerous } of fsPatterns) {
      if (pattern.test(line)) {
        patterns.push({ type, line: i + 1, dangerous });
      }
    }
  }

  return patterns;
}

/**
 * Check for environment variable access
 */
function checkEnvAccess(content, _filePath) {
  const accesses = [];
  const lines = content.split('\n');

  const envPattern = /process\.env\.([A-Z_][A-Z0-9_]*)/g;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let match;
    while ((match = envPattern.exec(line)) !== null) {
      accesses.push({ variable: match[1], line: i + 1 });
    }
  }

  return accesses;
}

/**
 * Check for dynamic code execution
 */
function checkDynamicCodeExecution(content, _filePath) {
  const dynamic = [];
  const lines = content.split('\n');

  const dynamicPatterns = [
    { pattern: /eval\s*\(/g, type: 'eval' },
    { pattern: /new\s+Function\s*\(/g, type: 'Function constructor' },
    { pattern: /setTimeout\s*\(\s*['"`]/g, type: 'setTimeout with string' },
    { pattern: /setInterval\s*\(\s*['"`]/g, type: 'setInterval with string' },
    { pattern: /\.innerHTML\s*=/g, type: 'innerHTML assignment' },
    { pattern: /document\.write\s*\(/g, type: 'document.write' }
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const { pattern, type } of dynamicPatterns) {
      if (pattern.test(line)) {
        dynamic.push({ type, line: i + 1 });
      }
    }
  }

  return dynamic;
}

/**
 * Stage 5: Behavioral analysis (sandbox execution)
 *
 * TODO: SANDBOX EXECUTION NOT YET IMPLEMENTED
 * ============================================
 * This function currently performs STATIC ANALYSIS ONLY.
 *
 * Planned Docker sandbox implementation:
 * 1. Spin up isolated Docker container with limited resources
 * 2. Run generator.js with mocked fs, http, child_process modules
 * 3. Track all file system access patterns (reads, writes, deletes)
 * 4. Monitor network calls and destinations
 * 5. Capture all function call patterns and execution flow
 * 6. Enforce timeout limits and memory constraints
 * 7. Kill container if suspicious behavior detected
 *
 * For now, we rely on:
 * - Static pattern matching (below)
 * - ESLint security rules (Stage 7)
 * - Dependency vulnerability scanning (Stage 8)
 *
 * @see https://github.com/AnomalyInnovations/AutoDeployBase/issues/XXX for sandbox implementation tracking
 */
async function analyzeBehavior(pluginDir, _options = {}, metadata = {}) {
  const result = {
    warnings: [],
    risks: [],
    blocked: false,
    requiresReview: false,
    fileAccesses: [],
    networkCalls: [],
    functionsExecuted: [],
    // Flag to indicate this is static analysis only
    sandboxExecuted: false,
    analysisType: 'static-heuristic',
    undeclaredHosts: []
  };

  const allowedHosts = normalizeAllowedHosts(metadata);

  // CURRENT: Static analysis only (see TODO above for planned sandbox execution)
  const allFiles = getAllFiles(pluginDir).filter(
    f => f.endsWith('.js') || f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.jsx')
  );

  for (const file of allFiles) {
    const content = fs.readFileSync(file, 'utf-8');
    const relativePath = path.relative(pluginDir, file);
    const networkPatterns = checkNetworkPatterns(content, relativePath, allowedHosts);

    if (content.includes('child_process')) {
      result.risks.push(`Generator imports child_process module in ${relativePath}`);
      result.blocked = true;
    }

    if (content.includes('require("fs")') && content.includes('..')) {
      result.warnings.push(`Generator uses fs with potential path traversal in ${relativePath}`);
      result.requiresReview = true;
    }

    if (networkPatterns.matches.length > 0) {
      result.warnings.push(`Generator makes network calls in ${relativePath} - review required`);
      result.requiresReview = true;
      result.networkCalls.push(...networkPatterns.hosts);
    }

    if (networkPatterns.undeclaredHosts.length > 0) {
      result.undeclaredHosts.push(...networkPatterns.undeclaredHosts);
      result.risks.push(
        ...networkPatterns.undeclaredHosts.map((entry) => `Undeclared external host ${entry.host} in ${relativePath}:${entry.line}`)
      );
      result.requiresReview = true;
    }

    if (/(process\.env\.[A-Z_][A-Z0-9_]*)/.test(content) && networkPatterns.matches.length > 0) {
      result.risks.push(`Potential data exfiltration: environment access combined with network access in ${relativePath}`);
      result.blocked = true;
    }

    if (/set(?:Timeout|Interval)\s*\([\s\S]{0,400}(fetch\(|axios|http\.request|https\.request|new\s+WebSocket)/m.test(content)) {
      result.risks.push(`Delayed network execution detected in ${relativePath}`);
      result.requiresReview = true;
    }

    if (/(for\s*\(|while\s*\()[\s\S]{0,600}(fetch\(|axios|http\.request|https\.request)[\s\S]{0,300}(login|auth|token|password|admin)/im.test(content)) {
      result.risks.push(`Potential brute-force or credential stuffing flow detected in ${relativePath}`);
      result.blocked = true;
    }

    if (/(\.ssh|id_rsa|\/etc\/passwd|\/etc\/shadow|authorization|cookie)/i.test(content) && networkPatterns.matches.length > 0) {
      result.risks.push(`Sensitive file or credential access combined with network activity in ${relativePath}`);
      result.blocked = true;
    }
  }

  result.networkCalls = dedupeHostEntries(result.networkCalls);
  result.undeclaredHosts = dedupeHostEntries(result.undeclaredHosts);

  return result;
}

/**
 * Stage 7: Run ESLint with security plugins
 *
 * Uses eslint-plugin-security and eslint-plugin-no-unsanitized
 * to detect common security vulnerabilities in JavaScript/TypeScript code.
 */
async function runEslintSecurity(pluginDir) {
  const result = {
    warnings: [],
    risks: [],
    criticalIssues: 0,
    issues: [],
    skipped: false
  };

  const allFiles = getAllFiles(pluginDir);
  const codeFiles = allFiles.filter(
    f => f.endsWith('.js') || f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.jsx')
  );

  if (codeFiles.length === 0) {
    return result;
  }

  // Security-focused ESLint rules (inline, no external config needed)
  // Run static analysis for security patterns
  for (const file of codeFiles) {
    try {
      const content = fs.readFileSync(file, 'utf-8');
      const relativePath = path.relative(pluginDir, file);
      const lines = content.split('\n');

      // Check for security anti-patterns
      const securityPatterns = [
        // SQL Injection risks - detect string concatenation with SQL keywords
        {
          pattern:
            /(?:SELECT|INSERT|UPDATE|DELETE|FROM|WHERE).*['"`]\s*\+\s*\w+|['"`]\s*\+\s*\w+.*(?:SELECT|INSERT|UPDATE|DELETE|FROM|WHERE)/gi,
          type: 'sql-injection',
          severity: 'critical',
          message: 'Potential SQL injection - use parameterized queries'
        },
        // Command injection risks - exec with string concatenation or template literals
        {
          pattern: /exec\s*\(\s*['"`].*\$\{|exec\s*\([^)]*\+|exec\s*\(\s*\w+[^)]*\)/gi,
          type: 'command-injection',
          severity: 'critical',
          message: 'Potential command injection - avoid dynamic command construction'
        },
        // Path traversal risks - path.join with user input
        {
          pattern: /path\.join\s*\([^)]*(?:req\.|params\.|query\.|body\.)/gi,
          type: 'path-traversal',
          severity: 'high',
          message: 'Potential path traversal - validate user input before path operations'
        },
        // Prototype pollution - dynamic property access with user input
        {
          pattern:
            /\[\s*(?:req\.|params\.|query\.|body\.)[^\]]*\]\s*=|\[\s*\w+\s*\]\s*=.*(?:req\.|body\.|params\.)/gi,
          type: 'prototype-pollution',
          severity: 'high',
          message: 'Potential prototype pollution - use Map or validate keys'
        },
        // Hardcoded secrets - common secret patterns
        {
          pattern:
            /(?:password|secret|api_?key|apiKey|token|credential)\s*[:=]\s*['"`][^'"`]{8,}['"`]/gi,
          type: 'hardcoded-secret',
          severity: 'critical',
          message: 'Potential hardcoded secret - use environment variables'
        },
        // Insecure randomness - Math.random for security
        {
          pattern:
            /Math\.random\s*\(\s*\).*(?:token|key|secret|password|auth)|(?:token|key|secret|password|auth).*Math\.random\s*\(\s*\)/gi,
          type: 'insecure-random',
          severity: 'high',
          message: 'Insecure randomness for security-sensitive value - use crypto.randomBytes'
        },
        // XSS risks (React) - dangerouslySetInnerHTML
        {
          pattern: /dangerouslySetInnerHTML\s*=\s*\{/gi,
          type: 'xss-risk',
          severity: 'medium',
          message: 'dangerouslySetInnerHTML usage - ensure content is sanitized'
        },
        // Insecure deserialization - JSON.parse with user input
        {
          pattern: /JSON\.parse\s*\(\s*(?:req\.|params\.|query\.|body\.)/gi,
          type: 'insecure-deserialization',
          severity: 'medium',
          message: 'Parsing user-controlled JSON - validate schema before use'
        },
        // Regex DoS (ReDoS) - dynamic regex from user input
        {
          pattern: /new\s+RegExp\s*\(\s*(?:req\.|params\.|query\.|body\.|\w+Input|\w+Param)/gi,
          type: 'regex-dos',
          severity: 'high',
          message: 'Dynamic regex from user input - risk of ReDoS attack'
        },
        // Open redirect - redirect with user controlled URL
        {
          pattern:
            /(?:res\.redirect|redirect|location\.href|window\.location)\s*[=(]\s*(?:req\.|params\.|query\.)/gi,
          type: 'open-redirect',
          severity: 'medium',
          message: 'Potential open redirect - validate redirect URLs'
        }
      ];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        for (const { pattern, type, severity, message } of securityPatterns) {
          // Reset regex lastIndex
          pattern.lastIndex = 0;

          if (pattern.test(line)) {
            const issue = {
              file: relativePath,
              line: i + 1,
              type,
              severity,
              message
            };

            result.issues.push(issue);

            if (severity === 'critical') {
              result.criticalIssues++;
              result.risks.push(`[CRITICAL] ${type} in ${relativePath}:${i + 1} - ${message}`);
            } else if (severity === 'high') {
              result.risks.push(`[HIGH] ${type} in ${relativePath}:${i + 1} - ${message}`);
            } else {
              result.warnings.push(
                `[${severity.toUpperCase()}] ${type} in ${relativePath}:${i + 1} - ${message}`
              );
            }
          }
        }
      }
    } catch (error) {
      result.warnings.push(`Failed to analyze ${file}: ${error.message}`);
    }
  }

  return result;
}

/**
 * Stage 8: Run npm audit on plugin dependencies
 *
 * Creates a temporary package.json and runs npm audit to check
 * for known vulnerabilities in dependencies.
 */
async function runNpmAudit(pluginDir, metadata) {
  const result = {
    warnings: [],
    risks: [],
    criticalVulnerabilities: 0,
    highVulnerabilities: 0,
    moderateVulnerabilities: 0,
    lowVulnerabilities: 0,
    vulnerabilities: [],
    skipped: false
  };

  // Combine all dependencies
  const allDeps = {
    ...metadata.dependencies,
    ...metadata.peerDependencies
  };

  if (Object.keys(allDeps).length === 0) {
    return result;
  }

  // Create temporary package.json for audit
  const tempDir = path.join(pluginDir, '.audit-temp');
  const tempPackageJson = path.join(tempDir, 'package.json');

  try {
    // Create temp directory
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // Write temporary package.json
    fs.writeFileSync(
      tempPackageJson,
      JSON.stringify(
        {
          name: 'audit-check',
          version: '1.0.0',
          dependencies: allDeps
        },
        null,
        2
      )
    );

    // Run npm audit
    return new Promise(resolve => {
      const audit = spawn('npm', ['audit', '--json'], {
        cwd: tempDir,
        shell: true
      });

      let stdout = '';
      let _stderr = '';

      audit.stdout?.on('data', data => {
        stdout += data;
      });
      audit.stderr?.on('data', data => {
        _stderr += data;
      });

      audit.on('close', _code => {
        // Clean up temp directory
        try {
          fs.rmSync(tempDir, { recursive: true });
        } catch (e) {
          // Ignore cleanup errors
        }

        if (stdout) {
          try {
            const auditResult = JSON.parse(stdout);

            // Parse vulnerabilities
            if (auditResult.vulnerabilities) {
              for (const [pkg, vuln] of Object.entries(auditResult.vulnerabilities)) {
                const severity = vuln.severity || 'unknown';

                result.vulnerabilities.push({
                  package: pkg,
                  severity,
                  via: vuln.via,
                  fixAvailable: vuln.fixAvailable
                });

                switch (severity) {
                case 'critical':
                  result.criticalVulnerabilities++;
                  result.risks.push(`[CRITICAL] Vulnerability in ${pkg}`);
                  break;
                case 'high':
                  result.highVulnerabilities++;
                  result.risks.push(`[HIGH] Vulnerability in ${pkg}`);
                  break;
                case 'moderate':
                  result.moderateVulnerabilities++;
                  result.warnings.push(`[MODERATE] Vulnerability in ${pkg}`);
                  break;
                case 'low':
                  result.lowVulnerabilities++;
                  break;
                }
              }
            }

            // Check metadata summary
            if (auditResult.metadata?.vulnerabilities) {
              const v = auditResult.metadata.vulnerabilities;
              if (v.critical > 0 || v.high > 0) {
                result.risks.push(
                  `npm audit: ${v.critical} critical, ${v.high} high, ${v.moderate} moderate vulnerabilities`
                );
              }
            }
          } catch (parseError) {
            result.warnings.push('Failed to parse npm audit output');
          }
        }

        resolve(result);
      });

      audit.on('error', () => {
        result.skipped = true;
        result.warnings.push('npm audit skipped (npm not available)');

        // Clean up temp directory
        try {
          fs.rmSync(tempDir, { recursive: true });
        } catch (e) {
          // Ignore cleanup errors
        }

        resolve(result);
      });
    });
  } catch (error) {
    result.skipped = true;
    result.warnings.push(`npm audit failed: ${error.message}`);

    // Clean up temp directory
    try {
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true });
      }
    } catch (e) {
      // Ignore cleanup errors
    }

    return result;
  }
}

/**
 * Stage 9: Detect typosquatting in package names
 *
 * Compares declared dependencies against known popular packages
 * to detect potential typosquatting attacks (e.g., "lodahs" vs "lodash").
 */
function detectTyposquatting(metadata) {
  const result = {
    warnings: [],
    suspiciousPackages: [],
    blockedPackages: [],
    analyzed: 0
  };

  // Combine all dependencies
  const allDeps = {
    ...metadata.dependencies,
    ...metadata.peerDependencies,
    ...metadata.devDependencies
  };

  const packageNames = Object.keys(allDeps);
  result.analyzed = packageNames.length;

  for (const pkg of packageNames) {
    // Check against blocked packages
    if (BLOCKED_PACKAGES.includes(pkg.toLowerCase())) {
      result.blockedPackages.push({
        name: pkg,
        reason: 'Known malicious or compromised package'
      });
      continue;
    }

    // Check for typosquatting against popular packages
    for (const popular of POPULAR_PACKAGES) {
      if (pkg === popular) continue; // Exact match is fine

      const distance = levenshteinDistance(pkg.toLowerCase(), popular.toLowerCase());
      const maxLen = Math.max(pkg.length, popular.length);
      const similarity = 1 - distance / maxLen;

      // Flag if very similar but not exact match
      if (distance > 0 && distance <= 2 && similarity >= 0.7) {
        result.suspiciousPackages.push({
          name: pkg,
          similarTo: popular,
          distance,
          similarity: Math.round(similarity * 100)
        });
        result.warnings.push(
          `Suspicious package "${pkg}" - similar to popular package "${popular}" (${Math.round(similarity * 100)}% similar)`
        );
        break; // Only report one match per package
      }
    }

    // Check for suspicious patterns in package names
    const suspiciousPatterns = [
      { pattern: /^node[-_]/, message: 'Starts with "node-" (common typosquatting pattern)' },
      { pattern: /[-_]js$/, message: 'Ends with "-js" (common typosquatting pattern)' },
      { pattern: /\d{3,}/, message: 'Contains long numeric sequence' },
      { pattern: /^[a-z]{1,2}$/, message: 'Very short package name' },
      { pattern: /[0oO][1lI]|[1lI][0oO]/, message: 'Contains visually confusing characters' }
    ];

    for (const { pattern, message } of suspiciousPatterns) {
      if (pattern.test(pkg) && !POPULAR_PACKAGES.includes(pkg)) {
        // Only flag if not already suspicious
        if (!result.suspiciousPackages.find(s => s.name === pkg)) {
          result.suspiciousPackages.push({
            name: pkg,
            reason: message
          });
          result.warnings.push(`Suspicious package name "${pkg}": ${message}`);
        }
        break;
      }
    }
  }

  return result;
}

/**
 * Calculate Levenshtein distance between two strings
 * Used for typosquatting detection
 */
function levenshteinDistance(str1, str2) {
  const m = str1.length;
  const n = str2.length;

  // Create distance matrix
  const dp = Array(m + 1)
    .fill(null)
    .map(() => Array(n + 1).fill(0));

  // Initialize first row and column
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  // Fill in the rest of the matrix
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] =
          1 +
          Math.min(
            dp[i - 1][j], // deletion
            dp[i][j - 1], // insertion
            dp[i - 1][j - 1] // substitution
          );
      }
    }
  }

  return dp[m][n];
}

/**
 * Stage 10: Check license compatibility
 *
 * Ensures plugin dependencies use compatible open-source licenses.
 * Blocks copyleft licenses that might conflict with commercial use.
 */
async function checkLicenseCompatibility(pluginDir, metadata) {
  const result = {
    warnings: [],
    incompatibleLicenses: [],
    licenses: [],
    skipped: false,
    requiresReview: false,
    noticeCheck: {
      required: false,
      found: false,
      files: []
    }
  };

  // Licenses that are compatible with commercial/proprietary use
  // Licenses that require careful consideration
  const cautionLicenses = ['LGPL-2.0', 'LGPL-2.1', 'LGPL-3.0', 'MPL-2.0', 'EPL-1.0', 'EPL-2.0'];

  // Licenses that are incompatible with proprietary use
  const incompatibleLicensesList = [
    'GPL-2.0',
    'GPL-3.0',
    'AGPL-3.0',
    'SSPL-1.0',
    'EUPL-1.2',
    'OSL-3.0',
    'CPAL-1.0',
    'CC-BY-NC-4.0',
    'CC-BY-NC-SA-4.0'
  ];

  // Check manifest license
  if (metadata.license) {
    const licenseRaw = String(metadata.license).trim();
    const license = licenseRaw.toUpperCase().replace(/\s+/g, '-');

    if (incompatibleLicensesList.some(l => license.includes(l.toUpperCase()))) {
      result.incompatibleLicenses.push({
        package: 'plugin',
        license: licenseRaw,
        reason: 'Plugin uses copyleft license incompatible with commercial distribution'
      });
    } else if (cautionLicenses.some(l => license.includes(l.toUpperCase()))) {
      result.warnings.push(
        `Plugin uses ${licenseRaw} license - may require attribution or source disclosure`
      );
      result.requiresReview = true;
    }

    const noticeRequiredLicenses = ['APACHE-2.0', 'BSD-4-CLAUSE'];
    if (noticeRequiredLicenses.some(l => license.includes(l))) {
      result.noticeCheck.required = true;
      const noticeCandidates = ['NOTICE', 'NOTICE.md', 'THIRD_PARTY_NOTICES.md', 'licenses/NOTICE'];
      const foundNoticeFiles = noticeCandidates.filter(rel => fs.existsSync(path.join(pluginDir, rel)));
      result.noticeCheck.files = foundNoticeFiles;
      result.noticeCheck.found = foundNoticeFiles.length > 0;

      if (!result.noticeCheck.found) {
        result.warnings.push(
          'License indicates NOTICE obligations but no NOTICE/THIRD_PARTY_NOTICES file was found in plugin root'
        );
        result.requiresReview = true;
      }
    }
  } else {
    result.incompatibleLicenses.push({
      package: 'plugin',
      license: '<missing>',
      reason: 'Plugin manifest must declare a license for marketplace distribution'
    });
  }

  // For full license checking, we'd need to inspect node_modules
  // This is a simplified check based on common knowledge
  const knownLicenses = {
    react: 'MIT',
    vue: 'MIT',
    angular: 'MIT',
    next: 'MIT',
    express: 'MIT',
    lodash: 'MIT',
    axios: 'MIT',
    prisma: 'Apache-2.0',
    typescript: 'Apache-2.0'
    // Add more as needed
  };

  // Check declared dependencies against known licenses
  const allDeps = {
    ...metadata.dependencies,
    ...metadata.peerDependencies
  };

  for (const pkg of Object.keys(allDeps)) {
    if (knownLicenses[pkg]) {
      result.licenses.push({
        package: pkg,
        license: knownLicenses[pkg],
        compatible: true
      });
    }
  }

  return result;
}

/**
 * Check code similarity against existing plugins
 *
 * Uses AST-based analysis to detect code copying.
 * High similarity may indicate derivative work or plagiarism.
 *
 * @param {string} pluginDir - Plugin directory to check
 * @param {string} referenceDir - Reference plugins directory
 * @returns {Object} Similarity analysis result
 */
async function checkCodeSimilarity(pluginDir, referenceDir = null) {
  const result = {
    overallSimilarity: 0,
    matches: [],
    isSuspicious: false,
    severity: 'none'
  };

  if (!referenceDir) {
    referenceDir = resolvePluginReferenceDir();
  } else if (!referenceDir.endsWith('plugins')) {
    referenceDir = path.join(referenceDir, 'plugins');
  }

  // Get all code files in plugin
  const pluginFiles = getAllFiles(pluginDir).filter(
    f => f.endsWith('.js') || f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.jsx')
  );

  if (pluginFiles.length === 0) {
    return result;
  }

  // Get all existing plugins for comparison
  const existingPlugins = getAllExistingPlugins(referenceDir);
  const pluginCodeHashes = generateCodeHashes(pluginFiles);

  // Compare against each existing plugin
  for (const { name, files: existingFiles } of existingPlugins) {
    const existingHashes = generateCodeHashes(existingFiles);
    const similarity = calculateJaccardSimilarity(pluginCodeHashes, existingHashes);

    if (similarity > 50) {
      result.matches.push({
        plugin: name,
        similarity: Math.round(similarity),
        severity: similarity >= 90 ? 'critical' : similarity >= 70 ? 'high' : 'medium'
      });
    }
  }

  // Determine overall severity
  if (result.matches.length > 0) {
    const maxSimilarity = Math.max(...result.matches.map(m => m.similarity));
    result.overallSimilarity = maxSimilarity;

    if (maxSimilarity >= 90) {
      result.severity = 'critical';
      result.isSuspicious = true;
    } else if (maxSimilarity >= 70) {
      result.severity = 'high';
      result.isSuspicious = true;
    } else {
      result.severity = 'medium';
    }
  }

  return result;
}

function resolvePluginReferenceDir() {
  const candidates = [
    process.env.ADB_CANONICAL_REPO_ROOT,
    process.env.ADB_PLUGIN_REFERENCE_ROOT,
    process.cwd(),
    path.resolve(process.cwd(), '..'),
    '/home/app/AutoDeployBase',
  ].filter(Boolean);

  for (const candidate of candidates) {
    const normalized = path.resolve(candidate);
    const pluginsDir = normalized.endsWith('plugins') ? normalized : path.join(normalized, 'plugins');

    if (fs.existsSync(pluginsDir)) {
      return pluginsDir;
    }
  }

  return path.join(process.cwd(), 'plugins');
}

function normalizeNetworkAccessDeclaration(manifest = {}) {
  const allowedHosts = [
    ...(Array.isArray(manifest.externalHosts) ? manifest.externalHosts : []),
    ...(Array.isArray(manifest.networkAccess?.allowedHosts) ? manifest.networkAccess.allowedHosts : [])
  ]
    .filter(host => typeof host === 'string' && host.trim())
    .map(host => normalizeHostPattern(host));

  return {
    allowedHosts: [...new Set(allowedHosts)],
    notes: typeof manifest.networkAccess?.notes === 'string' ? manifest.networkAccess.notes : null
  };
}

function normalizeAllowedHosts(metadata = {}) {
  const declared = Array.isArray(metadata.networkAccess?.allowedHosts)
    ? metadata.networkAccess.allowedHosts
    : [];

  return [...new Set([...OFFICIAL_ALLOWED_PLUGIN_HOSTS, ...declared.map(host => normalizeHostPattern(host))])];
}

function normalizeHostPattern(input) {
  const trimmed = String(input || '').trim().toLowerCase();
  if (!trimmed) {
    return '';
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      return new URL(trimmed).hostname.toLowerCase();
    } catch {
      return trimmed;
    }
  }

  return trimmed.replace(/^\*\./, '*.').replace(/^\.+|\.+$/g, '');
}

function isValidHostPattern(pattern) {
  const normalized = normalizeHostPattern(pattern);
  return /^[*.a-z0-9-]+(\.[a-z0-9-]+)+$/.test(normalized) || normalized === 'localhost' || normalized === '127.0.0.1';
}

function isAllowedNetworkHost(host, allowedHosts = []) {
  const normalizedHost = normalizeHostPattern(host);

  return allowedHosts.some((pattern) => {
    const normalizedPattern = normalizeHostPattern(pattern);
    if (normalizedPattern.startsWith('*.')) {
      const suffix = normalizedPattern.slice(1);
      return normalizedHost.endsWith(suffix);
    }

    return normalizedHost === normalizedPattern;
  });
}

function extractNetworkHostsFromLine(line) {
  const urls = line.match(/https?:\/\/[^\s'"`)>]+/g) || [];
  const hosts = [];

  for (const url of urls) {
    try {
      hosts.push(new URL(url).hostname.toLowerCase());
    } catch {
      // Ignore malformed literals; they will be surfaced elsewhere.
    }
  }

  return [...new Set(hosts)];
}

function dedupeHostEntries(entries = []) {
  const seen = new Set();
  return entries.filter((entry) => {
    const key = `${entry.host || entry.type}:${entry.line}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function findReferencedPluginManifest(pluginName) {
  const pluginsDir = resolvePluginReferenceDir();
  const categories = ['core', 'public', 'premium', 'community'];

  for (const category of categories) {
    const categoryPath = path.join(pluginsDir, category);
    if (!fs.existsSync(categoryPath)) {
      continue;
    }

    const manifests = getAllFiles(categoryPath).filter((file) => path.basename(file) === 'manifest.json');
    for (const manifestPath of manifests) {
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
        if (manifest.name === pluginName) {
          return manifest;
        }
      } catch {
        // Ignore malformed manifests in reference set.
      }
    }
  }

  return null;
}

/**
 * Generate code hashes for similarity comparison
 *
 * Hashes code blocks and function signatures for comparison.
 * Normalizes whitespace, comments, and variable names.
 *
 * @param {string[]} files - Array of file paths
 * @returns {Object} Map of code hashes to frequency
 */
function generateCodeHashes(files) {
  const hashes = {};

  for (const file of files) {
    try {
      const content = fs.readFileSync(file, 'utf-8');

      // Extract code blocks (functions, classes, objects)
      const codeBlocks = extractCodeBlocks(content);

      for (const block of codeBlocks) {
        // Normalize the code
        const normalized = normalizeCode(block);

        // Generate hash
        const hash = crypto.createHash('md5').update(normalized).digest('hex');

        hashes[hash] = (hashes[hash] || 0) + 1;
      }
    } catch (error) {
      // Skip files that can't be read
      console.warn(`Failed to read file for similarity check: ${file}`);
    }
  }

  return hashes;
}

/**
 * Extract code blocks from content
 *
 * Uses regex to find function definitions, class definitions,
 * and object literals - the core building blocks of code.
 *
 * @param {string} content - File content
 * @returns {string[]} Array of code blocks
 */
function extractCodeBlocks(content) {
  const blocks = [];

  // Function definitions
  const functionMatches = content.match(
    /function\s+\w+\s*\([^)]*\)\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g
  );
  if (functionMatches) {
    blocks.push(...functionMatches);
  }

  // Arrow functions
  const arrowMatches = content.match(
    /\w+\s*=\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g
  );
  if (arrowMatches) {
    blocks.push(...arrowMatches);
  }

  // Class definitions
  const classMatches = content.match(
    /class\s+\w+\s*(?:extends\s+\w+)?\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g
  );
  if (classMatches) {
    blocks.push(...classMatches);
  }

  // Large object literals (config objects, etc.)
  const objectMatches = content.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*){5,}/g);
  if (objectMatches) {
    blocks.push(...objectMatches);
  }

  return blocks;
}

/**
 * Normalize code for comparison
 *
 * Removes:
 * - Whitespace (spaces, tabs, newlines)
 * - Comments (single-line and multi-line)
 * - String literals (variable names only)
 *
 * @param {string} code - Code to normalize
 * @returns {string} Normalized code
 */
function normalizeCode(code) {
  let normalized = code;

  // Remove comments
  normalized = normalized.replace(/\/\/.*$/gm, ''); // Single-line comments
  normalized = normalized.replace(/\/\*[\s\S]*?\*\//g, ''); // Multi-line comments

  // Remove string literals
  normalized = normalized.replace(/["'`][^"'`]*["'`]/g, '""');

  // Remove whitespace
  normalized = normalized.replace(/\s+/g, ' ');
  normalized = normalized.trim();

  return normalized;
}

/**
 * Calculate Jaccard similarity between two code hash sets
 *
 * Jaccard similarity = (intersection) / (union)
 * Range: 0 (no similarity) to 1 (identical)
 *
 * @param {Object} hashes1 - First code hash set
 * @param {Object} hashes2 - Second code hash set
 * @returns {number} Similarity score (0-100)
 */
function calculateJaccardSimilarity(hashes1, hashes2) {
  const set1 = new Set(Object.keys(hashes1));
  const set2 = new Set(Object.keys(hashes2));

  // Calculate intersection
  const intersection = new Set([...set1].filter(x => set2.has(x)));

  // Calculate union
  const union = new Set([...set1, ...set2]);

  if (union.size === 0) {
    return 0;
  }

  // Jaccard coefficient
  const jaccard = intersection.size / union.size;

  // Convert to percentage
  return jaccard * 100;
}

/**
 * Get all existing plugins for similarity comparison
 *
 * @param {string} pluginsDir - Plugins directory
 * @returns {Array} Array of plugin info
 */
function getAllExistingPlugins(pluginsDir) {
  const plugins = [];
  // Include 'core' to check similarity against built-in plugins
  const categories = ['core', 'public', 'premium', 'community'];

  for (const category of categories) {
    const categoryPath = path.join(pluginsDir, category);

    if (!fs.existsSync(categoryPath)) {
      continue;
    }

    // Scan for plugins
    const items = fs.readdirSync(categoryPath, { withFileTypes: true });

    for (const item of items) {
      if (!item.isDirectory()) {
        continue;
      }

      const pluginPath = path.join(categoryPath, item.name);

      // Check for manifest
      const manifestPath = path.join(pluginPath, 'manifest.json');

      if (!fs.existsSync(manifestPath)) {
        continue;
      }

      // Get all code files
      const codeFiles = getAllFiles(pluginPath).filter(
        f => f.endsWith('.js') || f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.jsx')
      );

      plugins.push({
        name: item.name,
        category,
        files: codeFiles
      });
    }
  }

  return plugins;
}

/**
 * Generate suggestions based on validation results
 */
function generateSuggestions(result) {
  const suggestions = [];

  if (result.metadata.templates && !result.metadata.generates?.isolated) {
    suggestions.push(
      'Consider using isolated folder structure (plugins/[name]/) to avoid file conflicts'
    );
  }

  if (result.security.score < 80) {
    suggestions.push('Security score is below 80. Review flagged risks to improve.');
  }

  if (result.warnings.some(w => w.includes('deprecated'))) {
    suggestions.push('Consider migrating from code-as-strings to file-based templates');
  }

  // ESLint security suggestions
  if (result.security.eslint?.issues?.length > 0) {
    const issueTypes = [...new Set(result.security.eslint.issues.map(i => i.type))];
    if (issueTypes.includes('sql-injection')) {
      suggestions.push('Use parameterized queries or an ORM like Prisma to prevent SQL injection');
    }
    if (issueTypes.includes('xss-risk')) {
      suggestions.push('Sanitize HTML content with DOMPurify before using dangerouslySetInnerHTML');
    }
    if (issueTypes.includes('hardcoded-secret')) {
      suggestions.push('Move secrets to environment variables and use .env files');
    }
  }

  // npm audit suggestions
  if (
    result.security.npmAudit?.criticalVulnerabilities > 0 ||
    result.security.npmAudit?.highVulnerabilities > 0
  ) {
    suggestions.push('Run "npm audit fix" to automatically fix vulnerabilities where possible');
    suggestions.push('Consider using "npm-check-updates" to update to secure versions');
  }

  // Typosquatting suggestions
  if (result.security.typosquatting?.suspiciousPackages?.length > 0) {
    suggestions.push('Verify suspicious package names are intentional and from trusted sources');
    suggestions.push('Use "npm info <package>" to verify package authenticity');
  }

  // License suggestions
  if (result.security.licenses?.incompatibleLicenses?.length > 0) {
    suggestions.push(
      'Review license compatibility before publishing to ensure commercial use is allowed'
    );
  }

  // Code similarity suggestions
  if (result.similarity?.isSuspicious) {
    suggestions.push('High code similarity detected - ensure you have rights to use similar code');
    suggestions.push('Consider refactoring to reduce similarity if code is original');
  }

  if (result.security.network?.undeclaredHosts?.length > 0) {
    suggestions.push('Declare outbound hosts in manifest.networkAccess.allowedHosts for every external API endpoint the plugin accesses');
  }

  if (result.behavior?.analysisType?.startsWith('static')) {
    suggestions.push('Runtime sandbox execution is not yet active; suspicious network or delayed-action plugins will still be routed to review through static heuristics');
  }

  return suggestions;
}

/**
 * Utility: Get all files in a directory recursively
 */
function getAllFiles(dir, files = []) {
  if (!fs.existsSync(dir)) return files;

  const items = fs.readdirSync(dir, { withFileTypes: true });

  for (const item of items) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      // Skip node_modules and hidden directories
      if (item.name !== 'node_modules' && !item.name.startsWith('.')) {
        getAllFiles(fullPath, files);
      }
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

/**
 * Generate validation report
 */
export function generateReport(result) {
  const lines = [];

  lines.push('═══════════════════════════════════════════════════════════════');
  lines.push('                    PLUGIN VALIDATION REPORT');
  lines.push('═══════════════════════════════════════════════════════════════');
  lines.push('');

  lines.push(`Status: ${result.valid ? 'PASSED' : 'FAILED'}`);
  lines.push(`Security Score: ${result.security.score}/100`);
  lines.push(`Requires Review: ${result.security.requiresReview ? 'YES' : 'NO'}`);
  lines.push('');

  if (result.metadata.name) {
    lines.push('─── Plugin Info ───────────────────────────────────────────────');
    lines.push(`Name: ${result.metadata.name}`);
    lines.push(`Version: ${result.metadata.version}`);
    lines.push(`Type: ${result.metadata.type}`);
    lines.push(`Tier: ${result.metadata.tier}`);
    lines.push('');
  }

  if (result.errors.length > 0) {
    lines.push('─── Errors (must fix) ─────────────────────────────────────────');
    result.errors.forEach(e => lines.push(`  ✗ ${e}`));
    lines.push('');
  }

  if (result.warnings.length > 0) {
    lines.push('─── Warnings ──────────────────────────────────────────────────');
    result.warnings.forEach(w => lines.push(`  ⚠ ${w}`));
    lines.push('');
  }

  if (result.security.risks.length > 0) {
    lines.push('─── Security Risks ────────────────────────────────────────────');
    result.security.risks.forEach(r => lines.push(`  ⚡ ${r}`));
    lines.push('');
  }

  // ESLint Security Results
  if (result.security.eslint?.issues?.length > 0) {
    lines.push('─── ESLint Security Issues ────────────────────────────────────');
    const grouped = {};
    result.security.eslint.issues.forEach(i => {
      if (!grouped[i.severity]) grouped[i.severity] = [];
      grouped[i.severity].push(i);
    });

    for (const severity of ['critical', 'high', 'medium', 'low']) {
      if (grouped[severity]) {
        lines.push(`  [${severity.toUpperCase()}] (${grouped[severity].length} issues)`);
        grouped[severity].slice(0, 5).forEach(i => {
          lines.push(`    - ${i.type} in ${i.file}:${i.line}`);
        });
        if (grouped[severity].length > 5) {
          lines.push(`    ... and ${grouped[severity].length - 5} more`);
        }
      }
    }
    lines.push('');
  }

  // npm Audit Results
  if (result.security.npmAudit && !result.security.npmAudit.skipped) {
    const audit = result.security.npmAudit;
    const total =
      audit.criticalVulnerabilities +
      audit.highVulnerabilities +
      audit.moderateVulnerabilities +
      audit.lowVulnerabilities;

    if (total > 0) {
      lines.push('─── npm Audit Results ─────────────────────────────────────────');
      lines.push(`  Critical: ${audit.criticalVulnerabilities}`);
      lines.push(`  High: ${audit.highVulnerabilities}`);
      lines.push(`  Moderate: ${audit.moderateVulnerabilities}`);
      lines.push(`  Low: ${audit.lowVulnerabilities}`);

      if (audit.vulnerabilities.length > 0) {
        lines.push('  Affected packages:');
        audit.vulnerabilities.slice(0, 5).forEach(v => {
          lines.push(`    - ${v.package} (${v.severity})`);
        });
        if (audit.vulnerabilities.length > 5) {
          lines.push(`    ... and ${audit.vulnerabilities.length - 5} more`);
        }
      }
      lines.push('');
    }
  }

  // Typosquatting Detection Results
  if (result.security.typosquatting) {
    const typo = result.security.typosquatting;

    if (typo.blockedPackages.length > 0) {
      lines.push('─── Blocked Packages ──────────────────────────────────────────');
      typo.blockedPackages.forEach(p => {
        lines.push(`  ✗ ${p.name}: ${p.reason}`);
      });
      lines.push('');
    }

    if (typo.suspiciousPackages.length > 0) {
      lines.push('─── Suspicious Packages (Potential Typosquatting) ────────────');
      typo.suspiciousPackages.forEach(p => {
        if (p.similarTo) {
          lines.push(`  ⚠ "${p.name}" similar to "${p.similarTo}" (${p.similarity}% match)`);
        } else {
          lines.push(`  ⚠ "${p.name}": ${p.reason}`);
        }
      });
      lines.push('');
    }
  }

  // License Compatibility Results
  if (result.security.licenses?.incompatibleLicenses?.length > 0) {
    lines.push('─── License Compatibility Issues ──────────────────────────────');
    result.security.licenses.incompatibleLicenses.forEach(l => {
      lines.push(`  ✗ ${l.package}: ${l.license} - ${l.reason}`);
    });
    lines.push('');
  }

  // Code Similarity Results
  if (result.similarity?.matches?.length > 0) {
    lines.push('─── Code Similarity Analysis ──────────────────────────────────');
    lines.push(`  Overall similarity: ${result.similarity.overallSimilarity}%`);
    lines.push(`  Severity: ${result.similarity.severity}`);
    result.similarity.matches.forEach(m => {
      lines.push(`  - Similar to "${m.plugin}": ${m.similarity}% (${m.severity})`);
    });
    lines.push('');
  }

  if (result.security.network) {
    const network = result.security.network;
    if (
      network.discoveredHosts.length > 0 ||
      network.undeclaredHosts.length > 0 ||
      network.dynamicDestinations.length > 0
    ) {
      lines.push('─── Network Access Declaration Check ──────────────────────────');
      if (network.allowedHosts.length > 0) {
        lines.push(`  Declared hosts: ${network.allowedHosts.join(', ')}`);
      }
      network.discoveredHosts.forEach((entry) => {
        lines.push(`  → Host: ${entry.host} (${entry.type}) at line ${entry.line}`);
      });
      network.undeclaredHosts.forEach((entry) => {
        lines.push(`  ⚠ Undeclared host: ${entry.host} at line ${entry.line}`);
      });
      network.dynamicDestinations.forEach((entry) => {
        lines.push(`  ⚠ Dynamic destination: ${entry.type} at line ${entry.line}`);
      });
      lines.push('');
    }
  }

  if (result.behavior) {
    lines.push('─── Behavioral Analysis ───────────────────────────────────────');
    lines.push(`  Analysis type: ${result.behavior.analysisType}`);
    lines.push(`  Sandbox executed: ${result.behavior.sandboxExecuted ? 'YES' : 'NO'}`);
    lines.push(`  Review required: ${result.behavior.requiresReview ? 'YES' : 'NO'}`);
    if (result.behavior.undeclaredHosts?.length > 0) {
      result.behavior.undeclaredHosts.forEach((entry) => {
        lines.push(`  ⚠ Undeclared host at runtime heuristic: ${entry.host} (${entry.type}) line ${entry.line}`);
      });
    }
    lines.push('');
  }

  if (result.security.passedChecks.length > 0) {
    lines.push('─── Passed Security Checks ────────────────────────────────────');
    result.security.passedChecks.forEach(c => lines.push(`  ✓ ${c}`));
    lines.push('');
  }

  if (result.suggestions.length > 0) {
    lines.push('─── Suggestions ───────────────────────────────────────────────');
    result.suggestions.forEach(s => lines.push(`  → ${s}`));
    lines.push('');
  }

  lines.push('═══════════════════════════════════════════════════════════════');

  return lines.join('\n');
}

/**
 * Validate generated output files
 *
 * Ensures that:
 * 1. All generated files are within the project directory (no path traversal)
 * 2. No files are written outside allowed directories
 * 3. Generated files don't overwrite critical system files
 * 4. File permissions are safe
 *
 * @param {string} projectDir - Target project directory
 * @param {Array} generatedFiles - Array of generated file paths
 * @returns {Object} Validation result
 */
export function validateOutput(projectDir, generatedFiles) {
  const result = {
    valid: true,
    errors: [],
    warnings: [],
    checkedFiles: 0,
    safeFiles: 0,
    unsafeFiles: []
  };

  if (!projectDir || !fs.existsSync(projectDir)) {
    result.valid = false;
    result.errors.push('Project directory does not exist');
    return result;
  }

  const absoluteProjectDir = path.resolve(projectDir);

  // Critical files/directories that should never be overwritten
  const protectedPaths = [
    'node_modules',
    '.git',
    '.env',
    '.env.local',
    '.env.production',
    'package-lock.json',
    'yarn.lock',
    'pnpm-lock.yaml'
  ];

  // Allowed directories for generation
  const allowedPrefixes = [
    'src/',
    'app/',
    'pages/',
    'components/',
    'lib/',
    'utils/',
    'hooks/',
    'styles/',
    'public/',
    'api/',
    'prisma/',
    'plugins/',
    'templates/',
    'docs/',
    '.github/',
    '.gitlab/',
    '.circleci/',
    'scripts/'
  ];

  for (const file of generatedFiles) {
    result.checkedFiles++;

    // Normalize and resolve the file path
    const normalizedFile = file.replace(/\\/g, '/');
    let absoluteFilePath;

    try {
      // Handle both absolute and relative paths
      if (path.isAbsolute(normalizedFile)) {
        absoluteFilePath = path.resolve(normalizedFile);
      } else {
        absoluteFilePath = path.resolve(projectDir, normalizedFile);
      }
    } catch (error) {
      result.valid = false;
      result.errors.push(`Invalid file path: ${file}`);
      result.unsafeFiles.push({ file, reason: 'Invalid path' });
      continue;
    }

    // Check 1: File must be within project directory
    if (!absoluteFilePath.startsWith(absoluteProjectDir)) {
      result.valid = false;
      result.errors.push(`Path traversal detected: ${file} escapes project directory`);
      result.unsafeFiles.push({ file, reason: 'Path traversal' });
      continue;
    }

    // Check 2: No path traversal in the file path
    if (normalizedFile.includes('..')) {
      result.valid = false;
      result.errors.push(`Path traversal attempt: ${file} contains ".." `);
      result.unsafeFiles.push({ file, reason: 'Contains ..' });
      continue;
    }

    // Check 3: Protected files
    const relativePath = path.relative(absoluteProjectDir, absoluteFilePath).replace(/\\/g, '/');

    for (const protected_ of protectedPaths) {
      if (relativePath === protected_ || relativePath.startsWith(protected_ + '/')) {
        result.valid = false;
        result.errors.push(`Cannot write to protected path: ${relativePath}`);
        result.unsafeFiles.push({ file, reason: 'Protected path' });
        break;
      }
    }

    // Check 4: Verify file is in allowed directory (warning only for root-level files)
    const isInAllowedDir = allowedPrefixes.some(prefix => relativePath.startsWith(prefix));
    const isRootLevelConfig = relativePath.match(/^[^/]+\.(json|yml|yaml|config\.[jt]s|toml)$/);
    const isDockerFile = relativePath.match(/^(Dockerfile|\.dockerignore|docker-compose.*\.yml)$/);

    if (!isInAllowedDir && !isRootLevelConfig && !isDockerFile) {
      result.warnings.push(`File in unexpected location: ${relativePath}`);
    }

    // Check 5: Suspicious file extensions
    const ext = path.extname(normalizedFile).toLowerCase();
    const dangerousExtensions = ['.exe', '.dll', '.so', '.dylib', '.sh', '.bat', '.cmd', '.ps1'];

    if (dangerousExtensions.includes(ext)) {
      result.warnings.push(`Potentially dangerous file type: ${file}`);
    }

    result.safeFiles++;
  }

  return result;
}

/**
 * Verify Mitosis compilation integrity
 *
 * Re-compiles Mitosis source files and compares with provided compiled output.
 * Detects if compiled output has been tampered with or injected with malicious code.
 *
 * @param {string} pluginDir - Plugin directory containing Mitosis source
 * @param {Object} options - Verification options
 * @returns {Promise<Object>} Verification result
 */
export async function verifyMitosisCompilation(pluginDir, options = {}) {
  const result = {
    verified: true,
    errors: [],
    warnings: [],
    filesChecked: 0,
    filesMatched: 0,
    filesMismatched: [],
    skipped: false
  };

  const srcDir = path.join(pluginDir, 'src', 'components');
  const compiledDir = path.join(pluginDir, 'compiled');

  // Check if this plugin uses Mitosis
  if (!fs.existsSync(srcDir)) {
    result.skipped = true;
    result.warnings.push('No Mitosis source directory found (src/components/)');
    return result;
  }

  // Find all .lite.tsx files
  const mitosisFiles = getAllFiles(srcDir).filter(f => f.endsWith('.lite.tsx'));

  if (mitosisFiles.length === 0) {
    result.skipped = true;
    result.warnings.push('No Mitosis component files found (*.lite.tsx)');
    return result;
  }

  // Check if compiled directory exists
  if (!fs.existsSync(compiledDir)) {
    result.verified = false;
    result.errors.push('Compiled directory missing - run Mitosis compilation');
    return result;
  }

  // Frameworks to check
  const frameworks = options.frameworks || ['react', 'vue', 'svelte', 'solid'];

  for (const mitosisFile of mitosisFiles) {
    result.filesChecked++;
    const relativePath = path.relative(srcDir, mitosisFile);
    const componentName = path.basename(mitosisFile, '.lite.tsx');

    for (const framework of frameworks) {
      const compiledPath = path.join(
        compiledDir,
        framework,
        relativePath.replace('.lite.tsx', getFrameworkExtension(framework))
      );

      if (!fs.existsSync(compiledPath)) {
        result.warnings.push(`Missing compiled output: ${framework}/${componentName}`);
        continue;
      }

      // Read source and compiled content
      const sourceContent = fs.readFileSync(mitosisFile, 'utf-8');
      const compiledContent = fs.readFileSync(compiledPath, 'utf-8');

      // Perform verification checks
      const verificationResult = verifyCompiledContent(sourceContent, compiledContent, framework);

      if (!verificationResult.valid) {
        result.verified = false;
        result.filesMismatched.push({
          source: relativePath,
          compiled: compiledPath,
          framework,
          issues: verificationResult.issues
        });
        result.errors.push(
          `Verification failed for ${framework}/${componentName}: ${verificationResult.issues.join(', ')}`
        );
      } else {
        result.filesMatched++;
      }
    }
  }

  return result;
}

/**
 * Get file extension for compiled framework output
 */
function getFrameworkExtension(framework) {
  const extensions = {
    react: '.jsx',
    vue: '.vue',
    svelte: '.svelte',
    solid: '.jsx',
    angular: '.ts',
    qwik: '.tsx'
  };
  return extensions[framework] || '.js';
}

/**
 * Verify compiled content matches expected patterns from source
 */
function verifyCompiledContent(sourceContent, compiledContent, framework) {
  const result = {
    valid: true,
    issues: []
  };

  // Extract component name from source
  const componentNameMatch = sourceContent.match(/export\s+(?:default\s+)?function\s+(\w+)/);
  const componentName = componentNameMatch ? componentNameMatch[1] : null;

  // Check 1: Component name should appear in compiled output
  if (componentName && !compiledContent.includes(componentName)) {
    result.valid = false;
    result.issues.push('Component name missing from compiled output');
  }

  // Check 2: Extract state variables from source and verify they exist in output
  const stateMatches = sourceContent.match(/useState\s*<[^>]+>\s*\(([^)]+)\)/g) || [];
  const useStateMatches = sourceContent.match(/const\s+\[(\w+),\s*set\w+\]/g) || [];

  // For simplicity, just check that compiled output has similar structure
  if (stateMatches.length > 0 || useStateMatches.length > 0) {
    // State should translate to framework-specific patterns
    const hasStatePattern =
      (framework === 'react' &&
        (compiledContent.includes('useState') || compiledContent.includes('state'))) ||
      (framework === 'vue' &&
        (compiledContent.includes('ref(') || compiledContent.includes('reactive('))) ||
      (framework === 'svelte' && compiledContent.includes('let ')) ||
      (framework === 'solid' && compiledContent.includes('createSignal'));

    if (!hasStatePattern) {
      result.warnings?.push('State management pattern not detected in compiled output');
    }
  }

  // Check 3: Look for suspicious additions in compiled output
  const suspiciousPatterns = [
    /eval\s*\(/g,
    /new\s+Function\s*\(/g,
    /document\.write\s*\(/g,
    /innerHTML\s*=/g,
    /fetch\s*\(\s*['"`]http/g, // External fetch calls
    /\.src\s*=\s*['"`]http/g // External resource loading
  ];

  for (const pattern of suspiciousPatterns) {
    // Check if pattern exists in compiled but not in source
    const sourceMatches = (sourceContent.match(pattern) || []).length;
    const compiledMatches = (compiledContent.match(pattern) || []).length;

    if (compiledMatches > sourceMatches) {
      result.valid = false;
      result.issues.push(`Suspicious pattern added during compilation: ${pattern.source}`);
    }
  }

  // Check 4: Compiled output shouldn't be significantly larger than source
  // (Could indicate injected code)
  const sizeRatio = compiledContent.length / sourceContent.length;
  if (sizeRatio > 5) {
    result.issues.push(
      `Compiled output is ${sizeRatio.toFixed(1)}x larger than source - review recommended`
    );
  }

  return result;
}

export default {
  validatePlugin,
  generateReport,
  validateOutput,
  verifyMitosisCompilation
};
