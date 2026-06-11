const express = require('express');

const router = express.Router();
const MARKETPLACE_URL = process.env.AUTODEPLOYBASE_MARKETPLACE_URL || 'https://api.codenexus.cloud';
const API_TOKEN = process.env.AUTODEPLOYBASE_API_TOKEN || '';
const FALLBACK_PLUGINS = [
  { slug: 'feature-email', name: 'Email', description: 'Transactional email plugin', tier: 'public', price: null },
  { slug: 'feature-file-storage', name: 'File Storage', description: 'File upload and storage support', tier: 'public', price: null },
  { slug: 'feature-caching', name: 'Caching', description: 'App and API caching utilities', tier: 'public', price: null },
  { slug: 'auth-jwt', name: 'JWT Auth', description: 'JWT auth strategy and helpers', tier: 'public', price: null },
  { slug: 'codenexus-attribution', name: 'CodeNexus Attribution Footer', description: 'Official attribution footer plugin with verification metadata', tier: 'premium', price: null },
  { slug: 'feature-teams', name: 'Teams', description: 'Team workspaces and membership', tier: 'premium', price: 49 },
  { slug: 'feature-rbac', name: 'RBAC', description: 'Role-based access control', tier: 'premium', price: 79 }
];

router.get('/', async (_req, res) => {
  try {
    const base = MARKETPLACE_URL.endsWith('/') ? MARKETPLACE_URL.slice(0, -1) : MARKETPLACE_URL;
    const endpoint = base + '/api/setup/marketplace/plugins';
    const response = await fetch(endpoint, {
      headers: API_TOKEN ? { Authorization: 'Bearer ' + API_TOKEN } : undefined
    });
    if (!response.ok) {
      return res.json({
        plugins: FALLBACK_PLUGINS,
        warning: 'Marketplace unavailable (' + response.status + '). Showing fallback catalog.'
      });
    }

    const data = await response.json();
    const plugins = Array.isArray(data.plugins) ? data.plugins : [];
    return res.json({ plugins });
  } catch (error) {
    return res.json({
      plugins: FALLBACK_PLUGINS,
      warning: 'Marketplace lookup failed: ' + error.message + '. Showing fallback catalog.'
    });
  }
});

module.exports = router;
