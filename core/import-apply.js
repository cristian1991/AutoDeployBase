import fs from 'fs';
import path from 'path';

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function assertManagedPath(filePath, projectRoot, managedPrefixes) {
  const absolutePath = path.resolve(filePath);
  const normalizedTarget = absolutePath.replace(/\\/g, '/');
  const normalizedRoot = path.resolve(projectRoot).replace(/\\/g, '/');

  const withinManagedZone = managedPrefixes.some((prefix) => {
    const normalizedPrefix = path.resolve(projectRoot, prefix).replace(/\\/g, '/');
    return normalizedTarget === normalizedPrefix || normalizedTarget.startsWith(`${normalizedPrefix}/`);
  });

  if (!withinManagedZone) {
    throw new Error(
      `Import apply refused to write outside managed zones. Target: ${absolutePath}. Allowed roots: ${managedPrefixes
        .map((prefix) => path.resolve(projectRoot, prefix))
        .join(', ')}`
    );
  }

  if (!normalizedTarget.startsWith(`${normalizedRoot}/`) && normalizedTarget !== normalizedRoot) {
    throw new Error(`Import apply refused to write outside project root: ${absolutePath}`);
  }
}

function writeFileIfMissing(filePath, content, projectRoot, managedPrefixes) {
  assertManagedPath(filePath, projectRoot, managedPrefixes);

  if (fs.existsSync(filePath)) {
    return { wrote: false, path: filePath };
  }

  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content);
  return { wrote: true, path: filePath };
}

function writeFileAlways(filePath, content, projectRoot, managedPrefixes) {
  assertManagedPath(filePath, projectRoot, managedPrefixes);
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content);
  return { wrote: true, path: filePath };
}

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }

  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function isValidGuardLevel(value) {
  if (value === 'public' || value === 'authenticated') {
    return true;
  }

  return typeof value === 'string' && value.startsWith('permission:') && value.length > 'permission:'.length;
}

function walkFiles(dirPath, visit) {
  if (!fs.existsSync(dirPath)) {
    return;
  }

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, visit);
    } else {
      visit(fullPath);
    }
  }
}

function normalizeRoutePath(routePath) {
  if (!routePath.startsWith('/')) {
    return `/${routePath}`;
  }
  return routePath;
}

function extractMethodLiterals(rawValue) {
  const value = String(rawValue || '');
  if (value.includes(',') || value.includes("'") || value.includes('"') || value.includes('`')) {
    return [...value.matchAll(/['"`]([A-Za-z]+)['"`]/g)].map((match) => String(match[1]).toUpperCase());
  }
  return value ? [value.toUpperCase()] : [];
}

function discoverNextApiRoutes(root) {
  const routes = [];
  const appApiRoots = [path.join(root, 'app', 'api'), path.join(root, 'src', 'app', 'api')];
  const pagesApiRoots = [path.join(root, 'pages', 'api'), path.join(root, 'src', 'pages', 'api')];

  for (const apiRoot of appApiRoots) {
    walkFiles(apiRoot, (filePath) => {
      const rel = path.relative(apiRoot, filePath).replace(/\\/g, '/');
      if (!/\/route\.(js|ts|mjs|cjs|jsx|tsx)$/.test(rel) && !/^route\.(js|ts|mjs|cjs|jsx|tsx)$/.test(rel)) {
        return;
      }

      const routeRel = rel.replace(/\/route\.(js|ts|mjs|cjs|jsx|tsx)$/, '').replace(/^route\.(js|ts|mjs|cjs|jsx|tsx)$/, '');
      const routePath = normalizeRoutePath(path.posix.join('/api', routeRel));
      const source = fs.readFileSync(filePath, 'utf8');
      const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].filter((method) => {
        const functionPattern = new RegExp(`export\\s+(async\\s+)?function\\s+${method}\\b`);
        const constPattern = new RegExp(`export\\s+const\\s+${method}\\b`);
        return functionPattern.test(source) || constPattern.test(source);
      });

      if (methods.length === 0) {
        routes.push({ path: routePath, method: 'GET', source, kind: 'next-app-api' });
        return;
      }

      for (const method of methods) {
        routes.push({ path: routePath, method, source, kind: 'next-app-api' });
      }
    });
  }

  for (const apiRoot of pagesApiRoots) {
    walkFiles(apiRoot, (filePath) => {
      const rel = path.relative(apiRoot, filePath).replace(/\\/g, '/');
      if (!/\.(js|ts|mjs|cjs|jsx|tsx)$/.test(rel)) {
        return;
      }

      const routeRel = rel.replace(/\.(js|ts|mjs|cjs|jsx|tsx)$/, '');
      const routePath = normalizeRoutePath(path.posix.join('/api', routeRel));
      const source = fs.readFileSync(filePath, 'utf8');
      const methodAliases = ['req.method'];
      for (const aliasMatch of source.matchAll(/(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*req\.method\s*;/g)) {
        methodAliases.push(aliasMatch[1]);
      }
      if (/(?:const|let|var)\s*\{\s*method\s*\}\s*=\s*req\s*;/.test(source)) {
        methodAliases.push('method');
      }
      for (const aliasMatch of source.matchAll(/(?:const|let|var)\s*\{\s*method\s*:\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*\}\s*=\s*req\s*;/g)) {
        methodAliases.push(aliasMatch[1]);
      }
      const methodCollections = [];
      for (const collectionMatch of source.matchAll(/(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*\[\s*(['"`][A-Za-z]+['"`](?:\s*,\s*['"`][A-Za-z]+['"`])*)\s*\](?:\s+as\s+const)?\s*;/g)) {
        methodCollections.push({
          name: collectionMatch[1],
          values: collectionMatch[2],
        });
      }
      for (const collectionMatch of source.matchAll(/(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*new\s+Set\(\s*\[\s*(['"`][A-Za-z]+['"`](?:\s*,\s*['"`][A-Za-z]+['"`])*)\s*\](?:\s+as\s+const)?\s*\)\s*;/g)) {
        methodCollections.push({
          name: collectionMatch[1],
          values: collectionMatch[2],
        });
      }
      for (const collectionMatch of source.matchAll(/(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*\{\s*((?:(?:['"`])?[A-Za-z]+(?:['"`])?\s*:\s*true\s*,?\s*)+)\}\s*(?:as\s+const)?\s*;/g)) {
        const keys = [...String(collectionMatch[2]).matchAll(/(?:['"`])?([A-Za-z]+)(?:['"`])?\s*:\s*true/g)]
          .map((match) => `'${String(match[1]).toUpperCase()}'`)
          .join(', ');
        methodCollections.push({
          name: collectionMatch[1],
          values: keys,
        });
      }
      const methods = [
        ...source.matchAll(/\[\s*(['"`][A-Za-z]+['"`](?:\s*,\s*['"`][A-Za-z]+['"`])*)\s*\]\.includes\(\s*req\.method\s*\)/g),
        ...source.matchAll(/new\s+Set\(\s*\[\s*(['"`][A-Za-z]+['"`](?:\s*,\s*['"`][A-Za-z]+['"`])*)\s*\]\s*\)\.has\(\s*req\.method\s*\)/g),
        ...source.matchAll(/case\s+['"`]([A-Za-z]+)['"`]\s*:/g),
      ];
      const quotedMethod = `[\'\"\`]`;
      const methodWord = `([A-Za-z]+)`;

      for (const alias of methodAliases) {
        const escapedAlias = alias.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&');
        const aliasExpressions = [
          escapedAlias,
          `String\\(\\s*${escapedAlias}\\s*\\)`,
          `String\\(\\s*${escapedAlias}\\s*\\)\\.toLowerCase\\(\\s*\\)`,
          `${escapedAlias}\\.toLowerCase\\(\\s*\\)`,
        ];
        for (const aliasExpression of aliasExpressions) {
          methods.push(
            ...source.matchAll(new RegExp(`if\\s*\\(\\s*${aliasExpression}\\s*===\\s*${quotedMethod}${methodWord}${quotedMethod}\\s*\\)`, 'g')),
            ...source.matchAll(new RegExp(`if\\s*\\(\\s*${aliasExpression}\\s*!==\\s*${quotedMethod}${methodWord}${quotedMethod}\\s*\\)`, 'g')),
            ...source.matchAll(new RegExp(`${aliasExpression}\\s*===\\s*${quotedMethod}${methodWord}${quotedMethod}`, 'g')),
            ...source.matchAll(new RegExp(`${aliasExpression}\\s*===\\s*${quotedMethod}${methodWord}${quotedMethod}\\s*\\?`, 'g')),
            ...source.matchAll(new RegExp(`\\[\\s*(${quotedMethod}${methodWord}${quotedMethod}(?:\\s*,\\s*${quotedMethod}${methodWord}${quotedMethod})*)\\s*\\]\\.includes\\(\\s*${aliasExpression}\\s*\\)`, 'g')),
            ...source.matchAll(new RegExp(`new\\s+Set\\(\\s*\\[\\s*(${quotedMethod}${methodWord}${quotedMethod}(?:\\s*,\\s*${quotedMethod}${methodWord}${quotedMethod})*)\\s*\\]\\s*\\)\\.has\\(\\s*${aliasExpression}\\s*\\)`, 'g')),
          );

          const switchBlocks = [...source.matchAll(new RegExp(`switch\\s*\\(\\s*${aliasExpression}\\s*\\)\\s*\\{([\\s\\S]*?)\\}`, 'g'))];
          for (const switchBlock of switchBlocks) {
            methods.push(...String(switchBlock[1]).matchAll(/case\s+['"`]([A-Z]+)['"`]\s*:/g));
          }
        }
      }

      for (const collection of methodCollections) {
        const escapedCollection = collection.name.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&');
        for (const alias of methodAliases) {
          const escapedAlias = alias.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&');
          const aliasExpressions = [escapedAlias, `String\\(\\s*${escapedAlias}\\s*\\)`];
          for (const aliasExpression of aliasExpressions) {
            const collectionMatches = [...source.matchAll(new RegExp(`${escapedCollection}\\.includes\\(\\s*${aliasExpression}\\s*\\)`, 'g'))]
              .map(() => [null, collection.values]);
            methods.push(...collectionMatches);

            const setCollectionMatches = [...source.matchAll(new RegExp(`${escapedCollection}\\.has\\(\\s*${aliasExpression}\\s*\\)`, 'g'))]
              .map(() => [null, collection.values]);
            methods.push(...setCollectionMatches);

            const objectLookupMatches = [...source.matchAll(new RegExp(`${escapedCollection}\\s*\\[\\s*${aliasExpression}\\s*\\]`, 'g'))]
              .map(() => [null, collection.values]);
            methods.push(...objectLookupMatches);

            const objectHasOwnMatches = [
              ...source.matchAll(new RegExp(`Object\\.hasOwn\\(\\s*${escapedCollection}\\s*,\\s*${aliasExpression}\\s*\\)`, 'g')),
              ...source.matchAll(new RegExp(`Object\\.prototype\\.hasOwnProperty\\.call\\(\\s*${escapedCollection}\\s*,\\s*${aliasExpression}\\s*\\)`, 'g')),
            ].map(() => [null, collection.values]);
            methods.push(...objectHasOwnMatches);
          }
        }
      }

      const normalizedMethods = methods.flatMap((match) => extractMethodLiterals(match[1]));

      if (normalizedMethods.length === 0) {
        routes.push({ path: routePath, method: 'GET', source, kind: 'next-pages-api' });
        return;
      }

      for (const method of new Set(normalizedMethods)) {
        routes.push({ path: routePath, method, source, kind: 'next-pages-api' });
      }
    });
  }

  return routes;
}

function discoverReactBackendRoutes(root) {
  const candidates = [
    path.join(root, 'CodeNexusAPI', 'server', 'index-prisma.js'),
    path.join(root, 'CodeNexusAPI', 'server', 'index.js'),
    path.join(root, 'server', 'index.js'),
  ];

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) {
      continue;
    }

    const source = fs.readFileSync(filePath, 'utf8');
    const routes = [];
    const routeRegex = /(app|router)\.(get|post|put|patch|delete|head|options)\(\s*['"`]([^'"`]+)['"`]/g;
    const matches = [];
    let match = routeRegex.exec(source);
    while (match) {
      matches.push({
        index: match.index,
        method: String(match[2]).toUpperCase(),
        path: match[3],
      });
      match = routeRegex.exec(source);
    }

    for (let index = 0; index < matches.length; index += 1) {
      const current = matches[index];
      const next = matches[index + 1];
      const routeSource = source.slice(current.index, next ? next.index : source.length);
      routes.push({
        method: current.method,
        path: current.path,
        source: routeSource,
        kind: 'server-route',
      });
    }

    if (routes.length > 0) {
      return routes;
    }
  }

  return [];
}

function discoverImportRouteSeeds(root, framework) {
  const rawRoutes = framework === 'next'
    ? discoverNextApiRoutes(root)
    : discoverReactBackendRoutes(root);

  const unique = [];
  const seen = new Map();
  const routePriority = (route) => {
    switch (route?.kind) {
      case 'next-app-api':
        return 3;
      case 'next-pages-api':
        return 2;
      default:
        return 1;
    }
  };
  for (const route of rawRoutes) {
    const routePath = String(route?.path || '').trim();
    const method = String(route?.method || 'GET').toUpperCase();
    if (!routePath || !method) {
      continue;
    }

    const key = `${method} ${routePath}`;
    const existingIndex = seen.get(key);
    if (existingIndex !== undefined) {
      if (routePriority(route) > routePriority(unique[existingIndex])) {
        unique[existingIndex] = { path: routePath, method, source: route.source, kind: route.kind };
      }
      continue;
    }
    seen.set(key, unique.length);
    unique.push({ path: routePath, method, source: route.source, kind: route.kind });
  }

  return unique;
}

function discoverRenderableComponents(root) {
  const candidates = [
    path.join(root, 'components'),
    path.join(root, 'src', 'components'),
    path.join(root, 'app'),
    path.join(root, 'src', 'app'),
  ];

  const components = [];
  const seen = new Set();

  for (const base of candidates) {
    walkFiles(base, (filePath) => {
      const rel = path.relative(root, filePath).replace(/\\/g, '/');
      if (!/\.(tsx|jsx)$/.test(rel)) {
        return;
      }

      const normalized = rel.replace(/^src\//, 'src/');
      const isComponentPath = normalized.startsWith('components/') || normalized.startsWith('src/components/');
      const isAppComponent = normalized.startsWith('app/') || normalized.startsWith('src/app/');
      if (!isComponentPath && !isAppComponent) {
        return;
      }

      if (/\/api\//.test(normalized) || /\/route\.(tsx|jsx)$/.test(normalized) || /\/layout\.(tsx|jsx)$/.test(normalized)) {
        return;
      }

      if (seen.has(normalized)) {
        return;
      }
      seen.add(normalized);
      const source = fs.readFileSync(filePath, 'utf8');
      components.push({ path: normalized, source });
    });
  }

  return components;
}

const PLUGIN_DECLARATION_PROFILES = [
  {
    trigger: ['email', 'mail'],
    patterns: [/email/i, /mail/i, /send/i, /notify/i],
    sourceHints: [/sendEmail/i, /mailer/i, /nodemailer/i, /resend/i, /smtp/i, /notification/i],
    fallbackRoute: { path: '/api/email/send', method: 'POST', guard: 'authenticated' },
    fallbackComponents: {
      next: [{ path: 'components/email/Composer.tsx', mode: 'auto' }],
      react: [{ path: 'src/components/email/Composer.tsx', mode: 'auto' }],
    },
  },
  {
    trigger: ['auth', 'session', 'login', 'advanced-auth'],
    patterns: [/auth/i, /session/i, /login/i, /passkey/i, /magic/i, /sso/i, /password/i],
    sourceHints: [/getServerSession/i, /signIn/i, /signOut/i, /authorize/i, /session/i, /password/i, /reset/i],
    fallbackRoute: { path: '/api/auth/request-reset', method: 'POST', guard: 'public' },
    fallbackComponents: {
      next: [{ path: 'components/auth/SessionGate.tsx', mode: 'ssr' }],
      react: [{ path: 'src/components/auth/SessionGate.tsx', mode: 'ssr' }],
    },
  },
  {
    trigger: ['admin', 'dashboard'],
    patterns: [/admin/i, /dashboard/i, /settings/i, /plugin/i],
    sourceHints: [/dashboard/i, /admin/i, /settings/i, /plugin/i, /moderation/i],
  },
  {
    trigger: ['payment', 'payments', 'stripe', 'billing', 'checkout'],
    patterns: [/payment/i, /stripe/i, /billing/i, /checkout/i, /invoice/i, /subscription/i],
    sourceHints: [/stripe/i, /checkout/i, /invoice/i, /subscription/i, /webhook/i, /paymentIntent/i],
    fallbackRoute: { path: '/api/checkout/create', method: 'POST', guard: 'authenticated' },
    fallbackComponents: {
      next: [{ path: 'components/billing/CheckoutButton.tsx', mode: 'auto' }],
      react: [{ path: 'src/components/billing/CheckoutButton.tsx', mode: 'auto' }],
    },
  },
  {
    trigger: ['team', 'teams', 'workspace', 'member'],
    patterns: [/team/i, /workspace/i, /member/i, /invite/i],
    sourceHints: [/workspace/i, /teamId/i, /member/i, /invite/i, /organization/i],
    fallbackRoute: { path: '/api/teams/invite', method: 'POST', guard: 'authenticated' },
    fallbackComponents: {
      next: [{ path: 'components/teams/InviteMember.tsx', mode: 'auto' }],
      react: [{ path: 'src/components/teams/InviteMember.tsx', mode: 'auto' }],
    },
  },
  {
    trigger: ['rbac', 'role', 'permission'],
    patterns: [/rbac/i, /role/i, /permission/i],
    sourceHints: [/permission/i, /role/i, /authorize/i, /canAccess/i, /permit/i, /allow/i, /enforcePermission/i, /policy/i],
    fallbackRoute: { path: '/api/roles', method: 'GET', guard: 'authenticated' },
    fallbackComponents: {
      next: [{ path: 'components/auth/RoleGuard.tsx', mode: 'ssr' }],
      react: [{ path: 'src/components/auth/RoleGuard.tsx', mode: 'ssr' }],
    },
  },
  {
    trigger: ['file', 'storage', 'upload', 'media'],
    patterns: [/file/i, /storage/i, /upload/i, /media/i],
    sourceHints: [/upload/i, /bucket/i, /s3/i, /blob/i, /storage/i, /multipart/i],
    fallbackRoute: { path: '/api/files/upload', method: 'POST', guard: 'authenticated' },
    fallbackComponents: {
      next: [{ path: 'components/media/FileUploader.tsx', mode: 'csr' }],
      react: [{ path: 'src/components/media/FileUploader.tsx', mode: 'csr' }],
    },
  },
];

function getPluginProfile(pluginName) {
  const normalizedName = String(pluginName || '').toLowerCase();
  return PLUGIN_DECLARATION_PROFILES.find((profile) =>
    profile.trigger.some((item) => normalizedName.includes(item))
  ) || null;
}

function scoreCandidate(text, profile) {
  if (!profile) {
    return 0;
  }

  return profile.patterns.reduce((score, pattern, index) => {
    if (!pattern.test(text)) {
      return score;
    }

    return score + Math.max(1, profile.patterns.length - index);
  }, 0);
}

function scoreSourceHints(text, profile) {
  if (!profile || !Array.isArray(profile.sourceHints)) {
    return 0;
  }

  return profile.sourceHints.reduce((score, pattern, index) => {
    if (!pattern.test(text)) {
      return score;
    }

    return score + (profile.sourceHints.length - index + 1);
  }, 0);
}

function scoreRouteCandidate(route, profile) {
  if (!profile) {
    return 0;
  }

  const pathScore = scoreCandidate(route.path, profile);
  const sourceText = String(route.source || '');
  const sourceScore = scoreCandidate(sourceText, profile) * 2;
  const sourceHintScore = scoreSourceHints(sourceText, profile) * 3;
  const isRbacProfile = Array.isArray(profile.trigger)
    && profile.trigger.some((trigger) => ['rbac', 'role', 'permission'].includes(trigger));
  const permissionBoost = isRbacProfile && /(?:requireRole|requirePermission|authorize|canAccess|permit|allow|enforcePermission)\(/i.test(sourceText)
    ? 50
    : 0;

  return pathScore + sourceScore + sourceHintScore + permissionBoost;
}

function scoreComponentCandidate(component, profile) {
  if (!profile) {
    return 0;
  }

  const pathScore = scoreCandidate(component.path, profile);
  const sourceText = String(component.source || '');
  const sourceScore = scoreCandidate(sourceText, profile) * 2;
  const sourceHintScore = scoreSourceHints(sourceText, profile) * 3;
  return pathScore + sourceScore + sourceHintScore;
}

function sortByProfileMatch(items, profile, getText) {
  return [...items]
    .map((item, index) => ({
      item,
      index,
      score: scoreCandidate(getText(item), profile),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.index - b.index;
    })
    .map((entry) => entry.item);
}

function sortRoutesByProfileMatch(routes, profile) {
  return [...routes]
    .map((route, index) => ({
      route,
      index,
      score: scoreRouteCandidate(route, profile),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.index - b.index;
    })
    .map((entry) => entry.route);
}

function sortComponentsByProfileMatch(components, profile) {
  return [...components]
    .map((component, index) => ({
      component,
      index,
      score: scoreComponentCandidate(component, profile),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.index - b.index;
    })
    .map((entry) => entry.component);
}

function selectTopProfileMatches(items, profile, getText, limit) {
  const ranked = sortByProfileMatch(items, profile, getText);
  if (!profile) {
    return ranked.slice(0, Math.min(limit, ranked.length));
  }

  const positivelyMatched = ranked.filter((item) => scoreCandidate(getText(item), profile) > 0);
  if (positivelyMatched.length > 0) {
    return positivelyMatched.slice(0, Math.min(limit, positivelyMatched.length));
  }

  return ranked.slice(0, Math.min(limit, ranked.length));
}

function selectComponentsForPlugin(pluginName, discoveredComponents) {
  if (discoveredComponents.length === 0) {
    return [];
  }

  const profile = getPluginProfile(pluginName);
  const ranked = sortComponentsByProfileMatch(discoveredComponents, profile);
  const selected = profile
    ? ranked.filter((component) => scoreComponentCandidate(component, profile) > 0).slice(0, 3)
    : ranked.slice(0, 3);

  const finalSelection = selected.length > 0 ? selected : ranked.slice(0, 3);

  return finalSelection.map((component) => ({
    path: component.path,
    mode: inferRenderModeForSeedComponent(component.path, component.source),
  }));
}

function inferRenderModeForSeedComponent(componentPath, source = '') {
  const normalizedSource = String(source || '');

  if (/['"]use client['"]/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\buse(State|Effect|Memo|Callback|Reducer|Ref|Transition|DeferredValue|SyncExternalStore|Id)\s*\(/.test(normalizedSource)) {
    return 'csr';
  }

  if (/on[A-Z][A-Za-z0-9_]*\s*=\s*\{/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(window|document|localStorage|sessionStorage|navigator|matchMedia)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(indexedDB|caches\.|CacheStorage|IDBDatabase|IDBObjectStore)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(IntersectionObserver|MutationObserver|ResizeObserver|addEventListener|removeEventListener)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(File|Blob|FormData|DataTransfer|FileReader|URL\.createObjectURL|ondrop|ondragover)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(PaymentRequest|showOpenFilePicker\(|showSaveFilePicker\(|showDirectoryPicker\()\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(EventSource|WebSocket|BroadcastChannel|MessageChannel|SharedWorker)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(Worker|SharedArrayBuffer|postMessage\(|onmessage\s*=)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(navigator\.clipboard|ClipboardItem|Notification|geolocation|navigator\.share|navigator\.wakeLock|WakeLockSentinel|SpeechRecognition|webkitSpeechRecognition)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(navigator\.permissions|permissions\.query\()\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(navigator\.credentials|PublicKeyCredential|OTPCredential|FederatedCredential)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(navigator\.onLine|online|offline|connection\.|NetworkInformation|BatteryManager|getBattery\()\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(crypto\.subtle|CryptoKey|SubtleCrypto|crypto\.randomUUID\()\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(Gamepad|navigator\.getGamepads\(|navigator\.vibrate\(|vibrate\()\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(DeviceOrientationEvent|DeviceMotionEvent|Accelerometer|Gyroscope|Magnetometer|AbsoluteOrientationSensor|RelativeOrientationSensor)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(document\.visibilityState|visibilitychange|requestFullscreen\(|exitFullscreen\(|screen\.orientation|fullscreenElement)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(querySelector\(|querySelectorAll\(|getBoundingClientRect\(|scrollTo\(|scrollIntoView\(|classList\.|getComputedStyle\(|ResizeObserver|IntersectionObserver)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(DOMParser|XMLSerializer|CSSStyleSheet|createContextualFragment\()\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(getSelection\(|Selection\b|Range\b|requestPointerLock\(|PointerEvent\b)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(location\.|history\.|URLSearchParams\(|popstate|pushState\(|replaceState\()/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(MediaRecorder|AudioContext|webkitAudioContext|getUserMedia\(|mediaDevices\.getUserMedia\(|MediaStream)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(RTCPeerConnection|RTCDataChannel|RTCSessionDescription|mediaSession|navigator\.mediaSession)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(CanvasRenderingContext2D|WebGLRenderingContext|OffscreenCanvas|getContext\()/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(requestAnimationFrame|cancelAnimationFrame)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(animate\(|Animation\b|KeyframeEffect\b|AnimationTimeline\b)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(setTimeout|clearTimeout|setInterval|clearInterval|requestIdleCallback|cancelIdleCallback)\b/.test(normalizedSource)) {
    return 'csr';
  }

  if (/\b(performance\.|PerformanceObserver\b|performance\.now\(|performance\.mark\(|performance\.measure\()/.test(normalizedSource)) {
    return 'csr';
  }

  if (/['"]use server['"]/.test(normalizedSource)) {
    return 'ssr';
  }

  if (/from\s+['"]server-only['"]|import\s+['"]server-only['"]/.test(normalizedSource)) {
    return 'ssr';
  }

  if (/process\.env\.[A-Z0-9_]+/.test(normalizedSource)) {
    return 'ssr';
  }

  if (/from\s+['"](fs|fs\/promises|path|crypto|os|child_process|node:fs|node:fs\/promises|node:path|node:crypto|node:os|node:child_process|@prisma\/client|\.\/prisma|\.\.\/prisma|@\/lib\/prisma|next\/headers|next\/cache|next\/navigation|next\/server)['"]/.test(normalizedSource)) {
    return 'ssr';
  }

  if (/getServerSession|cookies\(|headers\(|redirect\(|notFound\(|draftMode\(|revalidatePath\(|revalidateTag\(|unstable_noStore\(|cache\(|await\s+[A-Za-z0-9_$]+\(/.test(normalizedSource)) {
    return 'ssr';
  }

  if (/\basync\s+function\b|export\s+default\s+async\s+function\b/.test(normalizedSource) && /^app\//.test(componentPath)) {
    return 'ssr';
  }

  return 'auto';
}

function inferGuardForSeedRoute(routePath, source = '', method = 'GET') {
  const normalizedSource = String(source || '');
  const normalizedMethod = String(method || 'GET').toUpperCase();

  const permissionMatch = normalizedSource.match(/(?:requireRole|requirePermission|authorize|canAccess|permit|allow|enforcePermission)\(\s*['"`]([a-z0-9:._-]+)['"`]/i);
  if (permissionMatch) {
    return `permission:${permissionMatch[1]}`;
  }

  if (normalizedMethod === 'OPTIONS') {
    if (/getServerSession|auth\(|requireAuth|ensureAuth|currentUser|req\.user|session\./i.test(normalizedSource)) {
      return 'authenticated';
    }
    return 'public';
  }

  if (normalizedMethod === 'HEAD') {
    if (/getServerSession|auth\(|requireAuth|ensureAuth|currentUser|req\.user|session\./i.test(normalizedSource)) {
      return 'authenticated';
    }
    return 'public';
  }

  if (/\b(webhook|callback|oauth\/callback|stripe\/webhook|billing\/webhook)\b/i.test(routePath)) {
    if (/getServerSession|auth\(|requireAuth|ensureAuth|currentUser|req\.user|session\./i.test(normalizedSource)) {
      return 'authenticated';
    }
    return 'public';
  }

  if (/^\/api\/(health|health\.json|healthcheck|healthz|ping|status|status\.json|statusz|ready|readyz|readiness|live|livez|liveness|metrics|version|version\.json|robots|robots\.txt|ads\.txt|app-ads\.txt|sitemap|sitemap\.xml|opensearch\.xml|favicon|favicon\.ico|manifest|manifest\.webmanifest|site\.webmanifest|browserconfig|browserconfig\.xml|security|security-policy|security\.txt|humans\.txt|assetlinks\.json|apple-app-site-association|jwks|jwks\.json|keys|webfinger|nodeinfo|verification|host-meta|host-meta\.json|terms|terms-of-service|privacy|privacy-policy|legal|cookies|cookies-policy|public)(\/|$)/.test(routePath)) {
    return 'public';
  }

  if (/\/((health|status)(\/|$)|live(\/|$)|ready(\/|$)|healthz(\/|$)|readyz(\/|$)|livez(\/|$))/i.test(routePath)) {
    return 'public';
  }

  if (/\/((docs)|(openapi)|(openapi\.json)|(swagger)|(swagger\.json)|(redoc)|(reference))(\/|$)/.test(routePath)) {
    return 'public';
  }

  if (/\/(jwks(\.json)?|keys)(\/|$)/.test(routePath)) {
    return 'public';
  }

  if (/\/\.well-known(\/|$)|apple-app-site-association(\/|$)/.test(routePath)) {
    return 'public';
  }

  if (/^\/api\/(auth|session|login|signin|signup|register|forgot|forgot-password|reset-password|request-reset|password-reset|verify-email|confirm-email|verify-token|email\/confirm|email\/verify|unsubscribe|confirm|verify|callback|oauth\/callback|sso\/callback|activate|activate-account|magic|magic-link|passkey|passwordless|passwordless\/callback|invite\/accept|invite\/verify|invite\/confirm|invitations\/accept|invitations\/verify|otp|otp\/verify|challenge|saml|oidc|oauth)(\/|$)/.test(routePath)) {
    if (/getServerSession|auth\(|requireAuth|ensureAuth|currentUser|req\.user|session\./i.test(normalizedSource)) {
      return 'authenticated';
    }
    return 'public';
  }

  return 'authenticated';
}

function selectRoutesForPlugin(pluginName, discoveredRoutes) {
  if (discoveredRoutes.length === 0) {
    return [];
  }

  const profile = getPluginProfile(pluginName);
  const ranked = sortRoutesByProfileMatch(discoveredRoutes, profile);
  const selected = profile
    ? ranked.filter((route) => scoreRouteCandidate(route, profile) > 0).slice(0, 3)
    : ranked.slice(0, 3);

  const finalSelection = selected.length > 0 ? selected : ranked.slice(0, 3);

  return finalSelection.map((route) => ({
    ...route,
    guard: inferGuardForSeedRoute(route.path, route.source),
  }));
}

function allocatePluginSelections(pluginNames, items, scoreItemForPlugin, limit, fallback) {
  if (pluginNames.length === 1) {
    const [pluginName] = pluginNames;
    const rankedEntries = [...items]
      .map((item, index) => ({ item, index, score: scoreItemForPlugin(item, pluginName) }))
      .sort((a, b) => {
        if (b.score !== a.score) {
          return b.score - a.score;
        }
        return a.index - b.index;
      });

    const positive = rankedEntries.filter((entry) => entry.score > 0);
    const ranked = (positive.length > 0 ? positive : rankedEntries)
      .slice(0, limit)
      .map((entry) => entry.item);

    return [{
      name: pluginName,
      ...(fallback(pluginName, ranked)),
    }];
  }

  const allocations = new Map(pluginNames.map((pluginName) => [pluginName, []]));

  for (const item of items) {
    let bestPlugin = null;
    let bestScore = 0;

    for (const pluginName of pluginNames) {
      const score = scoreItemForPlugin(item, pluginName);
      if (score > bestScore) {
        bestScore = score;
        bestPlugin = pluginName;
      }
    }

    if (bestPlugin) {
      allocations.get(bestPlugin).push({ item, score: bestScore });
    }
  }

  return pluginNames.map((pluginName) => {
    const ranked = (allocations.get(pluginName) || [])
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((entry) => entry.item);

    return {
      name: pluginName,
      ...(fallback(pluginName, ranked)),
    };
  });
}

function getPluginFallbackRoutes(pluginName) {
  const profile = getPluginProfile(pluginName);
  if (profile?.fallbackRoute) {
    return [profile.fallbackRoute];
  }

  return [{ path: '/api/example', method: 'GET', guard: 'authenticated' }];
}

function getFallbackComponentBase(framework) {
  return framework === 'react' ? 'src/components' : 'components';
}

function getPluginFallbackComponents(pluginName, framework) {
  const profile = getPluginProfile(pluginName);
  const frameworkKey = framework === 'react' ? 'react' : 'next';
  if (profile?.fallbackComponents?.[frameworkKey]) {
    return profile.fallbackComponents[frameworkKey];
  }

  return [];
}

export function applyImportPhaseOne({ projectDir, report, plan }) {
  if (report.blockers.length > 0) {
    throw new Error('Import apply is blocked. Resolve blockers from import audit report first.');
  }

  if (!['next', 'react'].includes(report.framework)) {
    throw new Error(`Import apply currently supports 'next' and 'react' lanes (detected: ${report.framework}).`);
  }

  const root = path.resolve(projectDir);
  const adbRoot = path.join(root, '.adb');
  const managedPrefixes = ['.adb/import', '.adb/contracts'];

  const manifestPath = path.join(adbRoot, 'import', 'manifest.json');
  const routeContractPath = path.join(adbRoot, 'contracts', 'route-guard.contract.json');
  const adapterContractPath = path.join(adbRoot, 'contracts', 'framework-adapter.contract.json');
  const readmePath = path.join(adbRoot, 'import', 'README.md');

  const manifest = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    sourceFramework: report.framework,
    mode: 'non-destructive',
    managedZones: ['.adb/import/*', '.adb/contracts/*'],
    appOwnedZones: ['app/**', 'src/**', 'pages/**', 'components/**', 'lib/**'],
    stage: 'phase-1-seam-bootstrap',
    planReference: {
      stageId: 'stage-2-adapter-seams',
      planSchemaVersion: plan.schemaVersion
    }
  };

  const routeContract = {
    schemaVersion: '1.0',
    contract: 'adb-route-guard',
    levels: ['public', 'authenticated', 'permission:*'],
    defaultLevel: 'authenticated',
    notes: [
      'All plugin backend routes must declare a guard level.',
      'Framework adapters map this contract to runtime-specific middleware.'
    ]
  };

  const adapterContract = {
    schemaVersion: '1.0',
    contract: 'adb-framework-adapter',
    framework: report.framework,
    requiredCapabilities: [
      'route-mapping',
      'request-context',
      'session-context-bridge',
      'error-shaping',
      'plugin-route-registration'
    ],
    notes: [
      'Adapters map framework internals to ADB contracts.',
      'Plugin implementations must not call framework internals directly.'
    ]
  };

  const readme = [
    '# ADB Import Artifacts',
    '',
    'This directory is generated by `autodeploybase import --apply` phase 1.',
    '',
    'Rules:',
    '- Non-destructive: existing app code remains app-owned.',
    '- ADB-managed zones: `.adb/import/*`, `.adb/contracts/*`.',
    '- Do not manually edit generated contract files unless explicitly part of migration maintenance.',
    '',
    'Next:',
    '1. Implement adapter wiring against `.adb/contracts/*.json`.',
    '2. Map plugin routes to guard contract levels.',
    '3. Proceed stage-by-stage according to `adb.import.plan.json`.',
    ''
  ].join('\n');

  const writes = [
    writeFileIfMissing(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, root, managedPrefixes),
    writeFileIfMissing(routeContractPath, `${JSON.stringify(routeContract, null, 2)}\n`, root, managedPrefixes),
    writeFileIfMissing(
      adapterContractPath,
      `${JSON.stringify(adapterContract, null, 2)}\n`,
      root,
      managedPrefixes
    ),
    writeFileIfMissing(readmePath, readme, root, managedPrefixes)
  ];

  const written = writes.filter((item) => item.wrote).map((item) => item.path);
  const skipped = writes.filter((item) => !item.wrote).map((item) => item.path);

  return {
    success: true,
    phase: 'phase-1-seam-bootstrap',
    written,
    skipped,
    managedRoot: adbRoot
  };
}

export function applyImportPhaseTwo({ projectDir, report, plan }) {
  if (report.blockers.length > 0) {
    throw new Error('Import apply is blocked. Resolve blockers from import audit report first.');
  }

  if (!['next', 'react'].includes(report.framework)) {
    throw new Error(`Import apply currently supports 'next' and 'react' lanes (detected: ${report.framework}).`);
  }

  const root = path.resolve(projectDir);
  const managedPrefixes = ['.adb/import', '.adb/contracts', '.adb/adapters'];
  const adapterName = report.framework;
  const isReactLane = adapterName === 'react';

  const adapterReadmePath = path.join(root, '.adb', 'adapters', adapterName, 'README.md');
  const routeBridgePath = path.join(root, '.adb', 'adapters', adapterName, 'route-bridge.stub.ts');
  const authBridgePath = path.join(root, '.adb', 'adapters', adapterName, 'auth-bridge.stub.ts');
  const dataBridgePath = path.join(root, '.adb', 'adapters', adapterName, 'data-bridge.stub.ts');
  const backendBridgeChecklistPath = path.join(root, '.adb', 'adapters', adapterName, 'backend-bridge.checklist.md');
  const renderContractPath = path.join(root, '.adb', 'contracts', 'render.contract.json');

  const adapterReadme = [
    `# ${adapterName} Adapter Stubs`,
    '',
    'These files are generated by `autodeploybase import --apply --phase 2`.',
    '',
    'Purpose:',
    '- Keep framework-specific wiring isolated from plugins.',
    '- Map ADB contracts to framework internals non-destructively.',
    ...(isReactLane
      ? [
        '- For Vite/React lane, route/auth/data bridges usually target backend HTTP endpoints instead of in-process runtime handlers.',
        '- Keep database/schema execution in backend services; frontend bridge should call stable API contracts.'
      ]
      : []),
    '',
    'Do not move these concerns into plugin code.',
    ''
  ].join('\n');

  const routeBridgeStub = isReactLane
    ? [
      'export type ADBRouteGuardLevel = "public" | "authenticated" | `permission:${string}`;',
      '',
      'export interface ADBRouteBridgeInput {',
      '  route: string;',
      '  guard: ADBRouteGuardLevel;',
      '}',
      '',
      'export interface ADBRouteProxyRule {',
      '  backendPath: string;',
      '  guard: ADBRouteGuardLevel;',
      '}',
      '',
      'export function mapRouteGuardToFrameworkMiddleware(input: ADBRouteBridgeInput): ADBRouteProxyRule {',
      '  // TODO(vite-react): map plugin route declarations to backend API proxy/gateway rules.',
      '  // Frontend route code should not enforce auth directly; backend remains policy source-of-truth.',
      '  return { backendPath: input.route, guard: input.guard };',
      '}',
      ''
    ].join('\n')
    : [
      'export type ADBRouteGuardLevel = "public" | "authenticated" | `permission:${string}`;',
      '',
      'export interface ADBRouteBridgeInput {',
      '  route: string;',
      '  guard: ADBRouteGuardLevel;',
      '}',
      '',
      'export function mapRouteGuardToFrameworkMiddleware(_input: ADBRouteBridgeInput) {',
      '  // TODO: map contract-level guards to framework middleware wiring.',
      '  return { middleware: "unimplemented" as const };',
      '}',
      ''
    ].join('\n');

  const authBridgeStub = isReactLane
    ? [
      'export interface ADBSessionContext {',
      '  userId: string | null;',
      '  roles: string[];',
      '  permissions: string[];',
      '}',
      '',
      'export async function getADBSessionContext(fetchImpl: typeof fetch = fetch) {',
      '  // TODO(vite-react): call your backend auth/session endpoint and normalize response to ADBSessionContext.',
      '  // Example source endpoints: /api/session, /auth/me, or BFF gateway equivalents.',
      '  void fetchImpl;',
      '  const context: ADBSessionContext = { userId: null, roles: [], permissions: [] };',
      '  return context;',
      '}',
      ''
    ].join('\n')
    : [
      'export interface ADBSessionContext {',
      '  userId: string | null;',
      '  roles: string[];',
      '  permissions: string[];',
      '}',
      '',
      'export async function getADBSessionContext() {',
      '  // TODO: bridge framework session/auth state into ADB auth contract.',
      '  const context: ADBSessionContext = { userId: null, roles: [], permissions: [] };',
      '  return context;',
      '}',
      ''
    ].join('\n');

  const dataBridgeStub = isReactLane
    ? [
      'export interface ADBDataAdapter {',
      '  query<T = unknown>(queryId: string, payload?: Record<string, unknown>): Promise<T>;',
      '}',
      '',
      'export function createADBDataAdapter(fetchImpl: typeof fetch = fetch): ADBDataAdapter {',
      '  return {',
      '    async query<T = unknown>(queryId: string, payload?: Record<string, unknown>) {',
      '      // TODO(vite-react): forward data operations to backend schema/DB service endpoints.',
      '      // Keep SQL/ORM execution on backend; frontend sends contract-safe query ids and payloads only.',
      '      void fetchImpl;',
      '      void queryId;',
      '      void payload;',
      '      return {} as T;',
      '    }',
      '  };',
      '}',
      ''
    ].join('\n')
    : [
      'export interface ADBDataAdapter {',
      '  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;',
      '}',
      '',
      'export function createADBDataAdapter(): ADBDataAdapter {',
      '  return {',
      '    async query() {',
      '      // TODO: map framework/app data layer to ADB data contract.',
      '      return [];',
      '    }',
      '  };',
      '}',
      ''
    ].join('\n');

  const renderContract = {
    schemaVersion: '1.0',
    contract: 'adb-render-mode',
    modes: ['auto', 'ssr', 'csr'],
    adapterNotes: [
      'Plugins declare render mode in ADB contract metadata.',
      'Framework adapters map render mode to framework-specific mechanics.',
      'For Next lane, `use client` components are treated as csr; default without `use client` remains framework default/auto.',
      'For React/Vite lane, component render mode defaults to csr unless an SSR-capable adapter/runtime is introduced.'
    ],
    planReference: {
      stageId: 'stage-2-adapter-seams',
      planSchemaVersion: plan.schemaVersion
    }
  };

  const backendBridgeChecklist = [
    '# React/Vite Backend Bridge Checklist',
    '',
    'Generated by `autodeploybase import --from react --apply --phase 2`.',
    '',
    'Use this checklist to map frontend adapters to backend API/auth/data contracts while keeping DB/schema execution server-side.',
    '',
    '## Route/API Bridge',
    '- [ ] Define backend base URL per environment (dev/staging/prod).',
    '- [ ] Map plugin route declarations to backend endpoint paths.',
    '- [ ] Confirm backend enforces guard policy (`public`/`authenticated`/`permission:*`).',
    '- [ ] Add consistent error envelope mapping in route bridge.',
    '',
    '## Auth/Session Bridge',
    '- [ ] Choose canonical session endpoint (`/api/session`, `/auth/me`, or BFF equivalent).',
    '- [ ] Normalize backend response to `ADBSessionContext` shape.',
    '- [ ] Ensure token/cookie handling happens in secure backend context.',
    '- [ ] Verify role/permission claims are stable across environments.',
    '',
    '## Data/Schema Bridge',
    '- [ ] Define contract-safe query IDs (no raw SQL in frontend bridge).',
    '- [ ] Map query IDs to backend schema/ORM handlers.',
    '- [ ] Version payload contracts for schema evolution.',
    '- [ ] Add backend observability for query ID, latency, and error class.',
    '',
    '## Validation Steps',
    '- [ ] Run `autodeploybase import . --from react --verify` after bridge wiring.',
    '- [ ] Run end-to-end flow for at least one auth-protected plugin route.',
    '- [ ] Capture p95 latency baseline before and after bridge activation.',
    ''
  ].join('\n');

  const writes = [
    writeFileIfMissing(adapterReadmePath, adapterReadme, root, managedPrefixes),
    writeFileIfMissing(routeBridgePath, routeBridgeStub, root, managedPrefixes),
    writeFileIfMissing(authBridgePath, authBridgeStub, root, managedPrefixes),
    writeFileIfMissing(dataBridgePath, dataBridgeStub, root, managedPrefixes),
    writeFileIfMissing(renderContractPath, `${JSON.stringify(renderContract, null, 2)}\n`, root, managedPrefixes)
  ];

  if (isReactLane) {
    writes.push(writeFileIfMissing(backendBridgeChecklistPath, backendBridgeChecklist, root, managedPrefixes));
  }

  const written = writes.filter((item) => item.wrote).map((item) => item.path);
  const skipped = writes.filter((item) => !item.wrote).map((item) => item.path);

  return {
    success: true,
    phase: 'phase-2-adapter-stub-bootstrap',
    written,
    skipped,
    managedRoot: path.join(root, '.adb')
  };
}

export function applyImportPhaseThree({ projectDir, report, plan, plugins = [] }) {
  if (report.blockers.length > 0) {
    throw new Error('Import apply is blocked. Resolve blockers from import audit report first.');
  }

  if (!['next', 'react'].includes(report.framework)) {
    throw new Error(`Import apply currently supports 'next' and 'react' lanes (detected: ${report.framework}).`);
  }

  const root = path.resolve(projectDir);
  const managedPrefixes = ['.adb/import', '.adb/contracts', '.adb/adapters', '.adb/plugins'];

  const pluginContractPath = path.join(root, '.adb', 'contracts', 'plugin-route-guard.contract.json');
  const onboardingManifestPath = path.join(root, '.adb', 'import', 'plugin-onboarding.manifest.json');
  const routeDeclarationPath = path.join(root, '.adb', 'import', 'plugin-route-declarations.json');
  const renderDeclarationPath = path.join(root, '.adb', 'import', 'plugin-render-declarations.json');
  const complianceReportPath = path.join(root, '.adb', 'import', 'plugin-guard-compliance.json');

  const uniquePlugins = [...new Set((plugins || []).filter(Boolean))];
  const discoveredRouteSeeds = discoverImportRouteSeeds(root, report.framework);
  const discoveredComponents = discoverRenderableComponents(root);

  const pluginContract = {
    schemaVersion: '1.0',
    contract: 'adb-plugin-route-guard',
    requiredRouteFields: ['path', 'method', 'guard'],
    acceptedGuards: ['public', 'authenticated', 'permission:*'],
    notes: [
      'Every plugin backend route must declare a guard level.',
      'Missing or invalid guards fail phase-3 apply compliance.'
    ],
    planReference: {
      stageId: 'stage-3-plugin-contract-onboarding',
      planSchemaVersion: plan.schemaVersion
    }
  };

  const onboardingManifest = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    framework: report.framework,
    stage: 'phase-3-plugin-onboarding',
    plugins: uniquePlugins,
    contractFile: '.adb/contracts/plugin-route-guard.contract.json',
    declarationFile: '.adb/import/plugin-route-declarations.json'
  };

  const declarationTemplate = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    plugins: allocatePluginSelections(
      uniquePlugins,
      discoveredRouteSeeds,
      (route, pluginName) => scoreRouteCandidate(route, getPluginProfile(pluginName)),
      3,
      (_pluginName, routes) => ({
        routes: routes.length > 0
          ? routes.map((route) => ({
              path: route.path,
              method: route.method,
              guard: inferGuardForSeedRoute(route.path, route.source, route.method),
            }))
          : getPluginFallbackRoutes(_pluginName),
      })
    )
  };

  const renderDeclarationTemplate = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    modes: ['auto', 'ssr', 'csr'],
    plugins: allocatePluginSelections(
      uniquePlugins,
      discoveredComponents,
      (component, pluginName) => scoreComponentCandidate(component, getPluginProfile(pluginName)),
      3,
      (_pluginName, components) => ({
        components: components.length > 0
          ? components.map((component) => ({
              path: component.path,
              mode: inferRenderModeForSeedComponent(component.path, component.source),
            }))
          : getPluginFallbackComponents(_pluginName, report.framework)
      })
    )
  };

  const writes = [
    writeFileIfMissing(
      pluginContractPath,
      `${JSON.stringify(pluginContract, null, 2)}\n`,
      root,
      managedPrefixes
    ),
    writeFileAlways(
      onboardingManifestPath,
      `${JSON.stringify(onboardingManifest, null, 2)}\n`,
      root,
      managedPrefixes
    ),
    writeFileIfMissing(
      routeDeclarationPath,
      `${JSON.stringify(declarationTemplate, null, 2)}\n`,
      root,
      managedPrefixes
    ),
    writeFileIfMissing(
      renderDeclarationPath,
      `${JSON.stringify(renderDeclarationTemplate, null, 2)}\n`,
      root,
      managedPrefixes
    )
  ];

  const declarations = readJsonIfExists(routeDeclarationPath);
  const declaredPlugins = declarations?.plugins || [];

  const violations = [];

  for (const pluginName of uniquePlugins) {
    const declaration = declaredPlugins.find((entry) => entry?.name === pluginName);

    if (!declaration) {
      violations.push({ plugin: pluginName, code: 'missing-declaration', message: 'Missing plugin declaration entry.' });
      continue;
    }

    const routes = Array.isArray(declaration.routes) ? declaration.routes : [];
    if (routes.length === 0) {
      violations.push({ plugin: pluginName, code: 'missing-routes', message: 'No declared routes found for plugin.' });
      continue;
    }

    for (const route of routes) {
      if (!route.path || !route.method) {
        violations.push({
          plugin: pluginName,
          code: 'invalid-route-shape',
          message: `Route declaration missing path or method (${JSON.stringify(route)}).`
        });
        continue;
      }

      if (!isValidGuardLevel(route.guard)) {
        violations.push({
          plugin: pluginName,
          code: 'invalid-guard',
          message: `Route ${route.method} ${route.path} has invalid guard '${route.guard}'.`
        });
      }
    }
  }

  const complianceReport = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    stage: 'phase-3-plugin-onboarding',
    pluginCount: uniquePlugins.length,
    status: violations.length === 0 ? 'passed' : 'failed',
    violations
  };

  writes.push(
    writeFileAlways(complianceReportPath, `${JSON.stringify(complianceReport, null, 2)}\n`, root, managedPrefixes)
  );

  const written = writes.filter((item) => item.wrote).map((item) => item.path);
  const skipped = writes.filter((item) => !item.wrote).map((item) => item.path);

  if (violations.length > 0) {
    throw new Error(
      `Phase-3 plugin guard compliance failed (${violations.length} issue(s)). See ${path.relative(root, complianceReportPath)}.`
    );
  }

  return {
    success: true,
    phase: 'phase-3-plugin-onboarding',
    written,
    skipped,
    managedRoot: path.join(root, '.adb')
  };
}
