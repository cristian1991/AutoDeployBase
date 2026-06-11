import fs from 'fs';
import path from 'path';

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function discoverBackendInventory(root) {
  const candidates = [
    path.join(root, 'CodeNexusAPI', 'server', 'index-prisma.js'),
    path.join(root, 'CodeNexusAPI', 'server', 'index.js'),
    path.join(root, 'server', 'index.js')
  ];

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) {
      continue;
    }

    const source = fs.readFileSync(filePath, 'utf8');
    const routes = [];
    const routeRegex = /(app|router)\.(get|post|put|patch|delete)\(\s*['"`]([^'"`]+)['"`]/g;
    let match = routeRegex.exec(source);
    while (match) {
      routes.push({
        method: String(match[2]).toUpperCase(),
        path: match[3]
      });
      match = routeRegex.exec(source);
    }

    const portMatch = source.match(/PORT\s*=\s*process\.env\.PORT\s*\|\|\s*(\d+)/);
    const defaultPort = portMatch ? Number(portMatch[1]) : null;

    return {
      sourceFile: filePath,
      routes,
      defaultPort,
      stack: filePath.includes('CodeNexusAPI') ? 'codenexus' : 'generic'
    };
  }

  return {
    sourceFile: null,
    routes: [],
    defaultPort: null,
    stack: null
  };
}

function routeExists(inventory, routePath, method) {
  return inventory.routes.some((entry) => entry.path === routePath && entry.method === method);
}

function inferBackendBaseUrl(inventory) {
  if (inventory.defaultPort) {
    return `http://localhost:${inventory.defaultPort}`;
  }

  return 'http://localhost:3000';
}

function inferAuthSessionEndpoint(inventory) {
  if (routeExists(inventory, '/api/auth/session', 'GET')) {
    return '/api/auth/session';
  }

  const candidates = ['/api/auth/me', '/api/session', '/auth/me'];
  for (const item of candidates) {
    if (routeExists(inventory, item, 'GET')) {
      return item;
    }
  }

  return '/api/session';
}

function inferAuthProvider(inventory, authSessionEndpoint) {
  const hasAuthJsRoutes = routeExists(inventory, '/api/auth/session', 'GET')
    && routeExists(inventory, '/api/auth/csrf', 'GET');

  if (hasAuthJsRoutes) {
    return {
      name: 'authjs-nextauth',
      endpoint: authSessionEndpoint,
      status: 'suggested'
    };
  }

  if (inventory.stack === 'codenexus') {
    return {
      name: 'codenexus-auth',
      endpoint: authSessionEndpoint,
      status: 'suggested'
    };
  }

  return {
    name: '',
    endpoint: authSessionEndpoint,
    status: 'pending'
  };
}

function suggestRouteMappingBackend(mapping, inventory) {
  const method = String(mapping.method || 'GET').toUpperCase();
  if (routeExists(inventory, mapping.adbRoute, method)) {
    return { backendRoute: mapping.adbRoute, method };
  }

  if (
    mapping.plugin === 'feature-email'
    && method === 'POST'
    && routeExists(inventory, '/api/auth/request-reset', 'POST')
  ) {
    return { backendRoute: '/api/auth/request-reset', method: 'POST' };
  }

  return null;
}

function suggestQueryMappingBackend(mapping, inventory) {
  const queryId = String(mapping.queryId || '');
  if (queryId.includes('dashboard') && routeExists(inventory, '/api/auth/check-default-password', 'POST')) {
    return { backendRoute: '/api/auth/check-default-password', method: 'POST' };
  }

  if (routeExists(inventory, '/api/health', 'GET')) {
    return { backendRoute: '/api/health', method: 'GET' };
  }

  return null;
}

function applyRouteSuggestions(mappings, inventory) {
  return mappings.map((item) => {
    if (isNonEmptyString(item.backendRoute)) {
      return item;
    }

    const suggested = suggestRouteMappingBackend(item, inventory);
    if (!suggested) {
      return item;
    }

    return {
      ...item,
      backendRoute: suggested.backendRoute,
      method: suggested.method,
      status: 'suggested'
    };
  });
}

function applyQuerySuggestions(mappings, inventory) {
  return mappings.map((item) => {
    if (isNonEmptyString(item.backendRoute)) {
      return item;
    }

    const suggested = suggestQueryMappingBackend(item, inventory);
    if (!suggested) {
      return item;
    }

    return {
      ...item,
      backendRoute: suggested.backendRoute,
      method: suggested.method,
      status: 'suggested'
    };
  });
}

function buildPrefilledRouteMappings(root) {
  const declarationPath = path.join(root, '.adb', 'import', 'plugin-route-declarations.json');
  const compliancePath = path.join(root, '.adb', 'import', 'plugin-guard-compliance.json');
  const declarations = readJsonIfExists(declarationPath);
  const compliance = readJsonIfExists(compliancePath);

  const violations = new Set(
    (compliance?.violations || [])
      .filter((entry) => entry?.plugin && entry?.method && entry?.route)
      .map((entry) => `${entry.plugin}|${String(entry.method).toUpperCase()}|${entry.route}`)
  );

  const mappings = [];
  for (const pluginEntry of declarations?.plugins || []) {
    for (const route of pluginEntry?.routes || []) {
      const method = String(route?.method || '').toUpperCase();
      const adbRoute = String(route?.path || '');
      if (!pluginEntry?.name || !method || !adbRoute) {
        continue;
      }

      const key = `${pluginEntry.name}|${method}|${adbRoute}`;
      mappings.push({
        plugin: pluginEntry.name,
        adbRoute,
        method,
        guard: route?.guard || 'authenticated',
        backendRoute: '',
        status: violations.has(key) ? 'needs-fix' : 'pending'
      });
    }
  }

  return mappings;
}

function buildPrefilledQueryMappings(routeMappings) {
  const pluginNames = [...new Set(routeMappings.map((entry) => entry.plugin).filter(Boolean))];
  return pluginNames.map((pluginName) => ({
    queryId: `${pluginName}.default`,
    backendRoute: '',
    method: 'POST',
    schemaVersion: 'v1',
    status: 'pending'
  }));
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function routeMappingKey(entry) {
  return `${entry?.plugin || ''}|${String(entry?.method || '').toUpperCase()}|${entry?.adbRoute || ''}`;
}

function mergeRouteMappings(prefilled, existing) {
  const existingMap = new Map((existing || []).map((entry) => [routeMappingKey(entry), entry]));
  return prefilled.map((entry) => {
    const prior = existingMap.get(routeMappingKey(entry));
    if (!prior) {
      return entry;
    }
    return {
      ...entry,
      backendRoute: isNonEmptyString(prior.backendRoute) ? prior.backendRoute : entry.backendRoute,
      status: isNonEmptyString(prior.status) ? prior.status : entry.status
    };
  });
}

function mergeQueryMappings(prefilled, existing) {
  const existingMap = new Map((existing || []).map((entry) => [entry?.queryId, entry]));
  return prefilled.map((entry) => {
    const prior = existingMap.get(entry.queryId);
    if (!prior) {
      return entry;
    }
    return {
      ...entry,
      backendRoute: isNonEmptyString(prior.backendRoute) ? prior.backendRoute : entry.backendRoute,
      status: isNonEmptyString(prior.status) ? prior.status : entry.status,
      schemaVersion: isNonEmptyString(prior.schemaVersion) ? prior.schemaVersion : entry.schemaVersion,
      method: isNonEmptyString(prior.method) ? prior.method : entry.method
    };
  });
}

export function createReactBridgePlan({ projectDir, report, prefillFromVerify = false }) {
  const root = path.resolve(projectDir);
  const now = new Date().toISOString();
  const backendInventory = discoverBackendInventory(root);
  const authSessionEndpoint = inferAuthSessionEndpoint(backendInventory);
  const authProvider = inferAuthProvider(backendInventory, authSessionEndpoint);
  const apiSignals = {
    appApiRoutes: Boolean(report?.signals?.appApiRoutes),
    pagesApiRoutes: Boolean(report?.signals?.pagesApiRoutes)
  };
  const prefilledRouteMappings = prefillFromVerify ? buildPrefilledRouteMappings(root) : [];
  const prefilledQueryMappings = prefillFromVerify ? buildPrefilledQueryMappings(prefilledRouteMappings) : [];
  const initialRouteMappings = prefilledRouteMappings.length > 0
    ? prefilledRouteMappings
    : [
      {
        plugin: 'feature-email',
        adbRoute: '/api/email/send',
        method: 'POST',
        guard: 'authenticated',
        backendRoute: '',
        status: 'pending'
      }
    ];
  const initialQueryMappings = prefilledQueryMappings.length > 0
    ? prefilledQueryMappings
    : [
      {
        queryId: 'dashboard.summary',
        backendRoute: '',
        method: 'POST',
        schemaVersion: 'v1',
        status: 'pending'
      }
    ];
  const suggestedRouteMappings = applyRouteSuggestions(initialRouteMappings, backendInventory);
  const suggestedQueryMappings = applyQuerySuggestions(initialQueryMappings, backendInventory);

  return {
    schemaVersion: '1.0',
    generatedAt: now,
    projectDir: root,
    framework: 'react',
    source: {
      from: report?.from || 'auto',
      readinessScore: typeof report?.readinessScore === 'number' ? report.readinessScore : 0,
      signals: apiSignals,
      backendInventory: {
        stack: backendInventory.stack,
        routeCount: backendInventory.routes.length,
        sourceFile: backendInventory.sourceFile
      }
    },
    bridgeTargets: {
      backendBaseUrl: {
        development: inferBackendBaseUrl(backendInventory),
        staging: '',
        production: ''
      },
      authSessionEndpoint,
      healthEndpoint: '/api/health'
    },
    routeBridge: {
      notes: [
        'Map plugin route declarations to backend endpoint paths.',
        'Keep guard policy enforcement in backend handlers.',
        'Standardize backend error envelope before frontend handling.'
      ],
      mappings: suggestedRouteMappings
    },
    authBridge: {
      notes: [
        'Normalize backend auth/session payload to ADBSessionContext.',
        'Do not expose raw tokens in frontend adapter state.'
      ],
      sessionShape: {
        userId: 'string | null',
        roles: 'string[]',
        permissions: 'string[]'
      },
      provider: authProvider
    },
    dataBridge: {
      notes: [
        'Use query identifiers, not raw SQL, in frontend adapters.',
        'Map query identifiers to backend schema/ORM handlers.'
      ],
      queryMappings: suggestedQueryMappings
    },
    prefill: {
      fromVerifyArtifacts: Boolean(prefillFromVerify),
      routeMappingsCount: prefilledRouteMappings.length,
      queryMappingsCount: prefilledQueryMappings.length
    },
    validationChecklist: [
      'Run import verify after implementing bridge mappings.',
      'Test one authenticated plugin route end-to-end.',
      'Capture p95 latency before and after bridge activation.'
    ]
  };
}

export function verifyReactBridgePlan({ projectDir, bridgePlanFile }) {
  const root = path.resolve(projectDir);
  const planPath = bridgePlanFile
    ? path.resolve(bridgePlanFile)
    : path.join(root, 'adb.import.bridge-plan.react.json');
  const plan = readJsonIfExists(planPath);

  const blockers = [];
  const warnings = [];

  if (!plan) {
    blockers.push('Bridge plan missing or invalid JSON. Generate with --write-bridge-plan first.');
  }

  if (plan && plan.framework !== 'react') {
    blockers.push(`Bridge plan framework must be 'react' (found '${plan.framework}').`);
  }

  const backendDevBase = plan?.bridgeTargets?.backendBaseUrl?.development;
  if (!isNonEmptyString(backendDevBase)) {
    blockers.push('bridgeTargets.backendBaseUrl.development is required.');
  }

  const authEndpoint = plan?.bridgeTargets?.authSessionEndpoint;
  if (!isNonEmptyString(authEndpoint)) {
    blockers.push('bridgeTargets.authSessionEndpoint is required.');
  }

  const routeMappings = Array.isArray(plan?.routeBridge?.mappings) ? plan.routeBridge.mappings : [];
  if (routeMappings.length === 0) {
    blockers.push('routeBridge.mappings must include at least one mapping.');
  }

  for (const route of routeMappings) {
    if (!isNonEmptyString(route?.backendRoute)) {
      blockers.push(`Route mapping missing backendRoute for ${route?.method || 'UNKNOWN'} ${route?.adbRoute || '<unknown>'}.`);
    }
    if ((route?.status || 'pending') === 'pending') {
      warnings.push(`Route mapping still pending for ${route?.method || 'UNKNOWN'} ${route?.adbRoute || '<unknown>'}.`);
    }
    if ((route?.status || '') === 'suggested') {
      warnings.push(`Route mapping is suggested (confirm target) for ${route?.method || 'UNKNOWN'} ${route?.adbRoute || '<unknown>'}.`);
    }
  }

  const queryMappings = Array.isArray(plan?.dataBridge?.queryMappings) ? plan.dataBridge.queryMappings : [];
  if (queryMappings.length === 0) {
    blockers.push('dataBridge.queryMappings must include at least one mapping.');
  }

  for (const query of queryMappings) {
    if (!isNonEmptyString(query?.queryId)) {
      blockers.push('Data query mapping missing queryId.');
      continue;
    }
    if (!isNonEmptyString(query?.backendRoute)) {
      blockers.push(`Data query mapping missing backendRoute for queryId '${query.queryId}'.`);
    }
    if ((query?.status || 'pending') === 'pending') {
      warnings.push(`Data query mapping still pending for queryId '${query.queryId}'.`);
    }
    if ((query?.status || '') === 'suggested') {
      warnings.push(`Data query mapping is suggested (confirm target) for queryId '${query.queryId}'.`);
    }
  }

  const readinessScore = Math.max(0, 100 - blockers.length * 20 - warnings.length * 5);

  return {
    schemaVersion: '1.0',
    verifiedAt: new Date().toISOString(),
    projectDir: root,
    bridgePlanFile: planPath,
    status: blockers.length === 0 ? 'ready' : 'not-ready',
    readinessScore,
    blockers,
    warnings,
    suggestions: blockers.length === 0
      ? ['Bridge plan is ready. Continue with verify/cutover validation.']
      : [
        'Fill backendRoute for each routeBridge mapping.',
        'Fill backendRoute for each dataBridge query mapping.',
        'Re-run --verify-bridge-plan after updates.'
      ]
  };
}

export function syncReactBridgePlanFromVerify({ projectDir, report, bridgePlanFile }) {
  const root = path.resolve(projectDir);
  const planPath = bridgePlanFile
    ? path.resolve(bridgePlanFile)
    : path.join(root, 'adb.import.bridge-plan.react.json');
  const existing = readJsonIfExists(planPath);

  const prefilled = createReactBridgePlan({
    projectDir: root,
    report,
    prefillFromVerify: true
  });

  const merged = {
    ...prefilled,
    bridgeTargets: {
      ...prefilled.bridgeTargets,
      ...(existing?.bridgeTargets || {})
    },
    authBridge: {
      ...prefilled.authBridge,
      ...(existing?.authBridge || {}),
      provider: {
        ...prefilled.authBridge.provider,
        ...(existing?.authBridge?.provider || {})
      }
    },
    routeBridge: {
      ...prefilled.routeBridge,
      ...(existing?.routeBridge || {}),
      mappings: mergeRouteMappings(
        prefilled.routeBridge?.mappings || [],
        existing?.routeBridge?.mappings || []
      )
    },
    dataBridge: {
      ...prefilled.dataBridge,
      ...(existing?.dataBridge || {}),
      queryMappings: mergeQueryMappings(
        prefilled.dataBridge?.queryMappings || [],
        existing?.dataBridge?.queryMappings || []
      )
    },
    prefill: {
      fromVerifyArtifacts: true,
      routeMappingsCount: (prefilled.routeBridge?.mappings || []).length,
      queryMappingsCount: (prefilled.dataBridge?.queryMappings || []).length
    },
    syncedAt: new Date().toISOString()
  };

  fs.writeFileSync(planPath, `${JSON.stringify(merged, null, 2)}\n`);

  return {
    planPath,
    routeMappingsCount: merged.prefill.routeMappingsCount,
    queryMappingsCount: merged.prefill.queryMappingsCount
  };
}

export function applyReactBridgePlan({ projectDir, bridgePlanFile, outputDir }) {
  const root = path.resolve(projectDir);
  const verify = verifyReactBridgePlan({ projectDir: root, bridgePlanFile });
  if (verify.status !== 'ready') {
    const details = verify.blockers.length > 0 ? verify.blockers.join(' | ') : 'unknown validation failure';
    throw new Error(`Bridge plan is not ready for apply: ${details}`);
  }

  const planPath = bridgePlanFile
    ? path.resolve(bridgePlanFile)
    : path.join(root, 'adb.import.bridge-plan.react.json');
  const plan = readJsonIfExists(planPath);
  if (!plan) {
    throw new Error(`Bridge plan not found or invalid JSON: ${planPath}`);
  }

  const generatedDir = outputDir
    ? path.resolve(outputDir)
    : path.join(root, '.adb', 'adapters', 'react', 'generated');
  ensureDir(generatedDir);

  const routeMap = (plan.routeBridge?.mappings || []).map((entry) => ({
    plugin: entry.plugin,
    method: String(entry.method || 'GET').toUpperCase(),
    adbRoute: entry.adbRoute,
    backendRoute: entry.backendRoute,
    guard: entry.guard
  }));

  const queryMap = (plan.dataBridge?.queryMappings || []).map((entry) => ({
    queryId: entry.queryId,
    method: String(entry.method || 'POST').toUpperCase(),
    backendRoute: entry.backendRoute,
    schemaVersion: entry.schemaVersion || 'v1'
  }));

  const config = {
    backendBaseUrl: plan.bridgeTargets?.backendBaseUrl || {},
    authSessionEndpoint: plan.bridgeTargets?.authSessionEndpoint || '/api/session',
    healthEndpoint: plan.bridgeTargets?.healthEndpoint || '/api/health',
    generatedAt: new Date().toISOString(),
    bridgePlanFile: planPath
  };

  const routeMapPath = path.join(generatedDir, 'route-map.json');
  const queryMapPath = path.join(generatedDir, 'query-map.json');
  const configPath = path.join(generatedDir, 'bridge-config.ts');
  const clientPath = path.join(generatedDir, 'bridge-client.ts');
  const hooksPath = path.join(generatedDir, 'bridge-hooks.ts');

  fs.writeFileSync(routeMapPath, `${JSON.stringify(routeMap, null, 2)}\n`);
  fs.writeFileSync(queryMapPath, `${JSON.stringify(queryMap, null, 2)}\n`);

  const configTs = [
    '// Generated by autodeploybase import --apply-bridge-plan',
    `export const ADB_BACKEND_BASE_URL = ${JSON.stringify(config.backendBaseUrl)} as const;`,
    `export const ADB_AUTH_SESSION_ENDPOINT = ${JSON.stringify(config.authSessionEndpoint)} as const;`,
    `export const ADB_HEALTH_ENDPOINT = ${JSON.stringify(config.healthEndpoint)} as const;`,
    `export const ADB_ROUTE_MAP = ${JSON.stringify(routeMap, null, 2)} as const;`,
    `export const ADB_QUERY_MAP = ${JSON.stringify(queryMap, null, 2)} as const;`,
    ''
  ].join('\n');

  const clientTs = [
    '// Generated by autodeploybase import --apply-bridge-plan',
    'import {',
    '  ADB_AUTH_SESSION_ENDPOINT,',
    '  ADB_BACKEND_BASE_URL,',
    '  ADB_QUERY_MAP,',
    '  ADB_ROUTE_MAP',
    "} from './bridge-config';",
    '',
    'type ADBEnv = keyof typeof ADB_BACKEND_BASE_URL;',
    'type ADBFetch = typeof fetch;',
    '',
    'export interface ADBBridgeRequestOptions {',
    '  backendBaseUrl?: string;',
    '  environment?: ADBEnv;',
    '  fetchImpl?: ADBFetch;',
    '  headers?: Record<string, string>;',
    '}',
    '',
    'export interface ADBRouteCallInput extends ADBBridgeRequestOptions {',
    '  adbRoute: string;',
    '  method: string;',
    '  body?: unknown;',
    '}',
    '',
    'export interface ADBQueryCallInput extends ADBBridgeRequestOptions {',
    '  queryId: string;',
    '  body?: unknown;',
    '}',
    '',
    'function resolveBaseUrl(input?: { backendBaseUrl?: string; environment?: ADBEnv }) {',
    '  if (input?.backendBaseUrl) return input.backendBaseUrl;',
    "  const env = input?.environment || 'development';",
    '  return ADB_BACKEND_BASE_URL[env] || ADB_BACKEND_BASE_URL.development;',
    '}',
    '',
    'function buildUrl(baseUrl: string, route: string) {',
    "  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;",
    "  const normalizedRoute = route.startsWith('/') ? route : `/${route}`;",
    '  return `${normalizedBase}${normalizedRoute}`;',
    '}',
    '',
    'export async function callRoute<T = unknown>(input: ADBRouteCallInput): Promise<T> {',
    "  const method = String(input.method || 'GET').toUpperCase();",
    '  const mapping = ADB_ROUTE_MAP.find((item) => item.adbRoute === input.adbRoute && item.method === method);',
    '  if (!mapping) {',
    '    throw new Error(`No bridge route mapping for ${method} ${input.adbRoute}`);',
    '  }',
    '  const fetchImpl = input.fetchImpl || fetch;',
    '  const url = buildUrl(resolveBaseUrl(input), mapping.backendRoute);',
    '  const response = await fetchImpl(url, {',
    '    method,',
    '    headers: {',
    "      'content-type': 'application/json',",
    '      ...(input.headers || {})',
    '    },',
    '    body: input.body === undefined ? undefined : JSON.stringify(input.body)',
    '  });',
    '  if (!response.ok) {',
    '    throw new Error(`Route bridge request failed (${response.status}) for ${method} ${input.adbRoute}`);',
    '  }',
    '  return (await response.json()) as T;',
    '}',
    '',
    'export async function callQuery<T = unknown>(input: ADBQueryCallInput): Promise<T> {',
    '  const mapping = ADB_QUERY_MAP.find((item) => item.queryId === input.queryId);',
    '  if (!mapping) {',
    "    throw new Error(`No bridge query mapping for queryId '${input.queryId}'`);",
    '  }',
    '  const fetchImpl = input.fetchImpl || fetch;',
    '  const url = buildUrl(resolveBaseUrl(input), mapping.backendRoute);',
    '  const response = await fetchImpl(url, {',
    '    method: mapping.method,',
    '    headers: {',
    "      'content-type': 'application/json',",
    '      ...(input.headers || {})',
    '    },',
    '    body: input.body === undefined ? undefined : JSON.stringify({',
    '      queryId: input.queryId,',
    '      payload: input.body',
    '    })',
    '  });',
    '  if (!response.ok) {',
    "    throw new Error(`Query bridge request failed (${response.status}) for queryId '${input.queryId}'`);",
    '  }',
    '  return (await response.json()) as T;',
    '}',
    '',
    'export async function getSessionContext<T = unknown>(options?: ADBBridgeRequestOptions): Promise<T> {',
    '  const fetchImpl = options?.fetchImpl || fetch;',
    '  const url = buildUrl(resolveBaseUrl(options), ADB_AUTH_SESSION_ENDPOINT);',
    '  const response = await fetchImpl(url, {',
    "    method: 'GET',",
    '    headers: { ...(options?.headers || {}) }',
    '  });',
    '  if (!response.ok) {',
    '    throw new Error(`Session bridge request failed (${response.status})`);',
    '  }',
    '  return (await response.json()) as T;',
    '}',
    ''
  ].join('\n');

  const hooksTs = [
    '// Generated by autodeploybase import --apply-bridge-plan',
    "import { useCallback, useState } from 'react';",
    "import { callQuery, callRoute, type ADBBridgeRequestOptions } from './bridge-client';",
    '',
    'export interface ADBHookState<T = unknown> {',
    '  loading: boolean;',
    '  data: T | null;',
    '  error: string | null;',
    '}',
    '',
    'function toErrorMessage(error: unknown) {',
    '  if (error instanceof Error) return error.message;',
    "  return 'Unknown bridge error';",
    '}',
    '',
    'export function useBridgeRoute<T = unknown>(defaults?: ADBBridgeRequestOptions) {',
    '  const [state, setState] = useState<ADBHookState<T>>({ loading: false, data: null, error: null });',
    '',
    '  const execute = useCallback(async (input: { adbRoute: string; method: string; body?: unknown; headers?: Record<string, string> }) => {',
    '    setState((prev) => ({ ...prev, loading: true, error: null }));',
    '    try {',
    '      const data = await callRoute<T>({',
    '        ...defaults,',
    '        ...input,',
    '        headers: { ...(defaults?.headers || {}), ...(input.headers || {}) }',
    '      });',
    '      setState({ loading: false, data, error: null });',
    '      return data;',
    '    } catch (error) {',
    '      const message = toErrorMessage(error);',
    '      setState({ loading: false, data: null, error: message });',
    '      throw error;',
    '    }',
    '  }, [defaults]);',
    '',
    '  return { ...state, execute };',
    '}',
    '',
    'export function useBridgeQuery<T = unknown>(defaults?: ADBBridgeRequestOptions) {',
    '  const [state, setState] = useState<ADBHookState<T>>({ loading: false, data: null, error: null });',
    '',
    '  const execute = useCallback(async (input: { queryId: string; body?: unknown; headers?: Record<string, string> }) => {',
    '    setState((prev) => ({ ...prev, loading: true, error: null }));',
    '    try {',
    '      const data = await callQuery<T>({',
    '        ...defaults,',
    '        ...input,',
    '        headers: { ...(defaults?.headers || {}), ...(input.headers || {}) }',
    '      });',
    '      setState({ loading: false, data, error: null });',
    '      return data;',
    '    } catch (error) {',
    '      const message = toErrorMessage(error);',
    '      setState({ loading: false, data: null, error: message });',
    '      throw error;',
    '    }',
    '  }, [defaults]);',
    '',
    '  return { ...state, execute };',
    '}',
    ''
  ].join('\n');

  fs.writeFileSync(configPath, configTs);
  fs.writeFileSync(clientPath, clientTs);
  fs.writeFileSync(hooksPath, hooksTs);

  return {
    generatedDir,
    routeMapPath,
    queryMapPath,
    configPath,
    clientPath,
    hooksPath,
    routeCount: routeMap.length,
    queryCount: queryMap.length
  };
}
