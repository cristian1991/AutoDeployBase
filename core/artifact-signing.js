/**
 * Artifact Signing System
 *
 * Signs plugin manifests for integrity verification.
 * We sign, we don't encrypt. Users can read the code,
 * they just can't tamper with it undetected.
 *
 * SECURITY PRINCIPLE: Signing proves authenticity and integrity.
 * If someone modifies a plugin, verification fails.
 * This doesn't prevent reading - it prevents tampering.
 */

import crypto from 'crypto';
import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

// Public key for verification (distributed with CLI)
// Private key is kept server-side for signing
const PUBLIC_KEY = readTemplate('extracted', 'PUBLIC_KEY.tpl');

/**
 * Plugin signature structure
 * @typedef {Object} PluginSignature
 * @property {string} pluginName - Name of the plugin
 * @property {string} version - Plugin version
 * @property {string} checksum - SHA-256 checksum of plugin contents
 * @property {string} signature - RSA signature of the manifest
 * @property {string} signedAt - ISO timestamp of signing
 * @property {string} signedBy - Signing authority identifier
 */

/**
 * Calculate checksum for plugin directory
 * @param {string} pluginPath - Path to plugin directory
 * @returns {Promise<string>} SHA-256 checksum
 */
export async function calculatePluginChecksum(pluginPath) {
  const hash = crypto.createHash('sha256');
  const files = await getPluginFiles(pluginPath);

  // Sort files for deterministic checksum
  files.sort();

  for (const file of files) {
    const content = fs.readFileSync(file);
    const relativePath = path.relative(pluginPath, file);
    // Include path in hash to detect file renames
    hash.update(relativePath);
    hash.update(content);
  }

  return hash.digest('hex');
}

/**
 * Get all files in plugin directory recursively
 * @param {string} dir - Directory path
 * @returns {Promise<string[]>} Array of file paths
 */
async function getPluginFiles(dir, visited = new Set(), depth = 0) {
  const files = [];

  const normalizedDir = path.resolve(dir);
  if (visited.has(normalizedDir) || depth > 20) {
    return files;
  }
  visited.add(normalizedDir);

  const items = fs.readdirSync(dir, { withFileTypes: true });

  for (const item of items) {
    const fullPath = path.join(dir, item.name);

    // Skip certain files/directories
    if (item.name === '.git' || item.name === 'node_modules' || item.name === '.signature') {
      continue;
    }

    if (item.isDirectory()) {
      files.push(...await getPluginFiles(fullPath, visited, depth + 1));
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

/**
 * Verify plugin signature
 * @param {string} pluginPath - Path to plugin directory
 * @returns {Promise<Object>} Verification result
 */
export async function verifyPluginSignature(pluginPath) {
  const signaturePath = path.join(pluginPath, '.signature');

  if (!fs.existsSync(signaturePath)) {
    return {
      valid: false,
      error: 'No signature file found',
      suggestion: 'Plugin may be unsigned or corrupted. Re-download from official source.'
    };
  }

  try {
    const signatureRaw = fs.readFileSync(signaturePath, 'utf-8');
    const signatureData = JSON.parse(signatureRaw);

    // Verify checksum matches
    const currentChecksum = await calculatePluginChecksum(pluginPath);

    if (currentChecksum !== signatureData.checksum) {
      return {
        valid: false,
        error: 'Checksum mismatch - plugin has been modified',
        expected: signatureData.checksum,
        actual: currentChecksum,
        suggestion: 'Plugin files have been modified since signing. Re-download from official source.'
      };
    }

    // Verify RSA signature
    const manifest = JSON.parse(fs.readFileSync(path.join(pluginPath, 'manifest.json'), 'utf-8'));
    const dataToVerify = JSON.stringify({
      name: manifest.name,
      version: manifest.version,
      checksum: signatureData.checksum,
      signedAt: signatureData.signedAt
    });

    const verifier = crypto.createVerify('SHA256');
    verifier.update(dataToVerify);

    const isValid = verifier.verify(PUBLIC_KEY, signatureData.signature, 'base64');

    if (!isValid) {
      return {
        valid: false,
        error: 'Invalid signature - plugin may be tampered with',
        suggestion: 'Signature verification failed. Re-download from official source.'
      };
    }

    // Check expiration (signatures valid for 1 year)
    const signedAt = new Date(signatureData.signedAt);
    const expiresAt = new Date(signedAt.getTime() + 365 * 24 * 60 * 60 * 1000);

    if (new Date() > expiresAt) {
      return {
        valid: false,
        error: 'Signature expired',
        signedAt: signatureData.signedAt,
        expiresAt: expiresAt.toISOString(),
        suggestion: 'Plugin signature has expired. Update to latest version.'
      };
    }

    return {
      valid: true,
      plugin: manifest.name,
      version: manifest.version,
      signedAt: signatureData.signedAt,
      signedBy: signatureData.signedBy
    };

  } catch (error) {
    if (String(error?.message || '').includes('ENOENT')) {
      return {
        valid: false,
        error: 'No signature file found',
        suggestion: 'Plugin may be unsigned or corrupted. Re-download from official source.'
      };
    }
    return {
      valid: false,
      error: `Signature verification error: ${error.message}`,
      suggestion: 'Signature file may be corrupted. Re-download plugin.'
    };
  }
}

/**
 * Create plugin signature (server-side only)
 * This function requires the private key and is only used during plugin publishing.
 *
 * @param {string} pluginPath - Path to plugin directory
 * @param {string} privateKey - RSA private key for signing
 * @returns {Promise<Object>} Signature data
 */
export async function createPluginSignature(pluginPath, privateKey) {
  const manifestPath = path.join(pluginPath, 'manifest.json');

  if (!fs.existsSync(manifestPath)) {
    throw new Error('Plugin manifest not found');
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  const checksum = await calculatePluginChecksum(pluginPath);
  const signedAt = new Date().toISOString();

  const dataToSign = JSON.stringify({
    name: manifest.name,
    version: manifest.version,
    checksum,
    signedAt
  });

  const signer = crypto.createSign('SHA256');
  signer.update(dataToSign);
  const signature = signer.sign(privateKey, 'base64');

  const signatureData = {
    pluginName: manifest.name,
    version: manifest.version,
    checksum,
    signature,
    signedAt,
    signedBy: 'AutoDeployBase Official'
  };

  // Write signature file
  const signaturePath = path.join(pluginPath, '.signature');
  fs.writeFileSync(signaturePath, JSON.stringify(signatureData, null, 2));

  return signatureData;
}

/**
 * Verify all cached plugins
 * @returns {Promise<Object>} Verification results for all plugins
 */
export async function verifyAllCachedPlugins() {
  const cacheDir = path.join(
    process.env.HOME || process.env.USERPROFILE,
    '.autodeploybase',
    'plugins'
  );

  if (!fs.existsSync(cacheDir)) {
    return { plugins: [], allValid: true };
  }

  const results = [];
  const pluginDirs = fs.readdirSync(cacheDir, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name);

  for (const pluginName of pluginDirs) {
    const pluginPath = path.join(cacheDir, pluginName);
    const result = await verifyPluginSignature(pluginPath);
    results.push({
      name: pluginName,
      ...result
    });
  }

  return {
    plugins: results,
    allValid: results.every(r => r.valid),
    invalid: results.filter(r => !r.valid)
  };
}

export default {
  calculatePluginChecksum,
  verifyPluginSignature,
  createPluginSignature,
  verifyAllCachedPlugins
};
