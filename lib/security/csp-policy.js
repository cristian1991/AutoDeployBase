import fs from 'node:fs';

const ALLOWED_DIRECTIVES = new Set([
  'default-src',
  'base-uri',
  'object-src',
  'frame-ancestors',
  'img-src',
  'font-src',
  'style-src',
  'script-src',
  'connect-src',
  'frame-src',
  'media-src',
  'worker-src',
  'form-action',
  'manifest-src',
  'prefetch-src',
  'report-uri',
  'report-to',
  'upgrade-insecure-requests',
  'block-all-mixed-content'
]);

const KEYWORD_SOURCE_PATTERN = /^'(self|none|unsafe-inline|unsafe-eval|strict-dynamic|report-sample|unsafe-hashes)'$/;
const HASH_SOURCE_PATTERN = /^'(sha256|sha384|sha512)-[A-Za-z0-9+/=]+'$/;
const NONCE_SOURCE_PATTERN = /^'nonce-[A-Za-z0-9+/_-]+'$/;
const SCHEME_SOURCE_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:$/;
const HOST_SOURCE_PATTERN = /^(https?:\/\/|wss?:\/\/)?(\*\.)?[A-Za-z0-9.-]+(?::\d{1,5})?(\/[^\s;]*)?$/;
const ROUTE_SOURCE_PATTERN = /^\/[A-Za-z0-9._~/:*-]*$/;

function dedupe(values) {
  return [...new Set(values)];
}

export function getBaseCspDirectives({ isDevelopment = false } = {}) {
  const directives = {
    'default-src': ["'self'"],
    'base-uri': ["'self'"],
    'object-src': ["'none'"],
    'frame-ancestors': ["'none'"],
    'form-action': ["'self'"],
    'script-src': ["'self'", 'https:'],
    'style-src': ["'self'", "'unsafe-inline'", 'https:'],
    'img-src': ["'self'", 'https:', 'data:', 'blob:'],
    'font-src': ["'self'", 'https:', 'data:'],
    'connect-src': ["'self'", 'https:', 'wss:'],
    'frame-src': ["'self'", 'https:'],
    'media-src': ["'self'", 'https:', 'data:', 'blob:'],
    'worker-src': ["'self'", 'blob:'],
    'manifest-src': ["'self'"],
    'upgrade-insecure-requests': []
  };

  if (isDevelopment) {
    directives['script-src'].push("'unsafe-eval'");
    directives['connect-src'].push('http:', 'ws:');
  }

  for (const key of Object.keys(directives)) {
    directives[key] = dedupe(directives[key]);
  }

  return directives;
}

export function resolveCspMode(mode) {
  const normalized = String(mode || '').trim().toLowerCase();
  if (normalized === 'dev' || normalized === 'development') {
    return 'dev';
  }
  if (normalized === 'prod' || normalized === 'production') {
    return 'prod';
  }
  return null;
}

function isValidSourceToken(token) {
  if (typeof token !== 'string') return false;
  if (!token.trim() || token.includes(';') || /[\r\n\t]/.test(token)) return false;

  return (
    KEYWORD_SOURCE_PATTERN.test(token) ||
    HASH_SOURCE_PATTERN.test(token) ||
    NONCE_SOURCE_PATTERN.test(token) ||
    SCHEME_SOURCE_PATTERN.test(token) ||
    HOST_SOURCE_PATTERN.test(token)
  );
}

function validateDirectiveExtension(directive, sources, { isDevelopment = false } = {}) {
  if (!ALLOWED_DIRECTIVES.has(directive)) {
    return { ok: false, reason: `directive '${directive}' is not allowlisted` };
  }

  if (!Array.isArray(sources)) {
    return { ok: false, reason: `directive '${directive}' must map to an array` };
  }

  const sanitized = [];
  for (const source of sources) {
    if (!isValidSourceToken(source)) {
      return { ok: false, reason: `directive '${directive}' has invalid source token '${String(source)}'` };
    }

    if (source === '*') {
      return { ok: false, reason: `directive '${directive}' cannot include '*'` };
    }

    if (directive === 'script-src' && source === "'unsafe-inline'") {
      return { ok: false, reason: "script-src cannot include 'unsafe-inline'" };
    }

    if (!isDevelopment && directive === 'script-src' && source === "'unsafe-eval'") {
      return { ok: false, reason: "script-src cannot include 'unsafe-eval' in production" };
    }

    sanitized.push(source);
  }

  return { ok: true, sources: dedupe(sanitized) };
}

function mergeDirectives(base, extension) {
  const merged = { ...base };
  for (const [directive, sources] of Object.entries(extension)) {
    const existing = Array.isArray(merged[directive]) ? merged[directive] : [];
    merged[directive] = dedupe([...existing, ...sources]);
  }
  return merged;
}

function parseExtensionPayload(rawPayload, { isDevelopment = false } = {}) {
  const errors = [];
  if (rawPayload === undefined || rawPayload === null || rawPayload === '') {
    return { global: {}, routes: [], errors };
  }

  let payload;
  try {
    payload = typeof rawPayload === 'string' ? JSON.parse(rawPayload) : rawPayload;
  } catch {
    return { global: {}, routes: [], errors: ['CSP extension payload is not valid JSON'] };
  }

  if (!payload || typeof payload !== 'object') {
    return { global: {}, routes: [], errors: ['CSP extension payload must be an object'] };
  }

  const global = {};
  const routes = [];

  const globalCandidate = payload.global;
  if (globalCandidate !== undefined) {
    if (!globalCandidate || typeof globalCandidate !== 'object' || Array.isArray(globalCandidate)) {
      errors.push('CSP global extension must be an object');
    } else {
      for (const [directive, sources] of Object.entries(globalCandidate)) {
        const result = validateDirectiveExtension(directive, sources, { isDevelopment });
        if (!result.ok) {
          errors.push(result.reason);
          continue;
        }
        global[directive] = result.sources;
      }
    }
  }

  const routeCandidate = payload.routes;
  if (routeCandidate !== undefined) {
    if (!Array.isArray(routeCandidate)) {
      errors.push('CSP route extensions must be an array');
    } else {
      for (const entry of routeCandidate) {
        if (!entry || typeof entry !== 'object') {
          errors.push('CSP route entry must be an object');
          continue;
        }
        const source = entry.source;
        const directives = entry.directives;
        if (typeof source !== 'string' || !ROUTE_SOURCE_PATTERN.test(source)) {
          errors.push(`CSP route source '${String(source)}' is invalid`);
          continue;
        }
        if (!directives || typeof directives !== 'object' || Array.isArray(directives)) {
          errors.push(`CSP route '${source}' directives must be an object`);
          continue;
        }

        const sanitizedDirectives = {};
        let routeInvalid = false;
        for (const [directive, sources] of Object.entries(directives)) {
          const result = validateDirectiveExtension(directive, sources, { isDevelopment });
          if (!result.ok) {
            errors.push(`CSP route '${source}': ${result.reason}`);
            routeInvalid = true;
            break;
          }
          sanitizedDirectives[directive] = result.sources;
        }

        if (!routeInvalid) {
          routes.push({ source, directives: sanitizedDirectives });
        }
      }
    }
  }

  return { global, routes, errors };
}

export function loadCspExtensions({ envValue, filePath, isDevelopment = false } = {}) {
  const allErrors = [];
  let envResult = { global: {}, routes: [], errors: [] };
  let fileResult = { global: {}, routes: [], errors: [] };

  if (envValue) {
    envResult = parseExtensionPayload(envValue, { isDevelopment });
    allErrors.push(...envResult.errors.map((e) => `[env] ${e}`));
  }

  if (filePath) {
    try {
      if (fs.existsSync(filePath)) {
        const fileContent = fs.readFileSync(filePath, 'utf8');
        fileResult = parseExtensionPayload(fileContent, { isDevelopment });
        allErrors.push(...fileResult.errors.map((e) => `[file] ${e}`));
      }
    } catch (error) {
      allErrors.push(`[file] Failed to read CSP extension file: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return {
    global: mergeDirectives(envResult.global, fileResult.global),
    routes: [...envResult.routes, ...fileResult.routes],
    errors: allErrors
  };
}

export function serializeCsp(directives) {
  return Object.entries(directives)
    .filter(([, sources]) => Array.isArray(sources))
    .map(([directive, sources]) => {
      if (sources.length === 0) return directive;
      return `${directive} ${sources.join(' ')}`;
    })
    .join('; ');
}

export function buildCspPolicies({ isDevelopment = false, envValue, filePath } = {}) {
  const base = getBaseCspDirectives({ isDevelopment });
  const extensions = loadCspExtensions({ envValue, filePath, isDevelopment });
  const globalDirectives = mergeDirectives(base, extensions.global);
  const routePolicies = extensions.routes.map((route) => ({
    source: route.source,
    directives: mergeDirectives(globalDirectives, route.directives)
  }));

  return {
    global: globalDirectives,
    routes: routePolicies,
    errors: extensions.errors
  };
}

export function buildSecurityHeaders({
  isDevelopment = false,
  mode,
  envValue,
  filePath
} = {}) {
  const resolvedMode = resolveCspMode(mode);
  const devMode = resolvedMode ? resolvedMode === 'dev' : isDevelopment;
  const policies = buildCspPolicies({ isDevelopment: devMode, envValue, filePath });

  const baseHeaders = [
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
    { key: 'Content-Security-Policy', value: serializeCsp(policies.global) }
  ];

  if (!devMode) {
    baseHeaders.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' });
  }

  const headers = [{ source: '/(.*)', headers: baseHeaders }];

  for (const routePolicy of policies.routes) {
    headers.push({
      source: routePolicy.source,
      headers: [
        ...baseHeaders.filter((header) => header.key !== 'Content-Security-Policy'),
        { key: 'Content-Security-Policy', value: serializeCsp(routePolicy.directives) }
      ]
    });
  }

  return {
    headers,
    errors: policies.errors
  };
}
