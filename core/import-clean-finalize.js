import fs from 'fs';
import path from 'path';

const SOURCE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx']);
const CANONICAL_AUTH_ROUTES = {
  setup: '/_adb/setup',
  login: '/_adb/login',
  resetPassword: '/_adb/reset-password'
};

function readFileIfExists(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function walkSourceFiles(rootDir) {
  if (!fs.existsSync(rootDir)) {
    return [];
  }

  const out = [];
  const stack = [rootDir];

  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });

    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') {
          continue;
        }
        stack.push(full);
        continue;
      }

      const ext = path.extname(entry.name).toLowerCase();
      if (SOURCE_EXTENSIONS.has(ext)) {
        out.push(full);
      }
    }
  }

  return out;
}

function collectLegacyRouteFindings({ root, files }) {
  const findings = [];
  const checks = [
    {
      code: 'legacy-route-setup',
      pattern: /path=["']\/Setup["']\s+element=\{<(?!LegacyAuthRedirect|Navigate)|window\.location\.(?:href|pathname)\s*=\s*["']\/Setup["']|createPageUrl\(["']Setup["']\)/,
      message: 'Legacy setup route reference found. Use /_adb/setup as canonical auth route.'
    },
    {
      code: 'legacy-route-login',
      pattern: /path=["']\/Login["']\s+element=\{<(?!LegacyAuthRedirect|Navigate)|window\.location\.(?:href|pathname)\s*=\s*["']\/Login["']|createPageUrl\(["']Login["']\)|location\.pathname\s*!==\s*["']\/Login["']/,
      message: 'Legacy login route reference found. Use /_adb/login as canonical auth route.'
    },
    {
      code: 'legacy-route-reset-password',
      pattern: /path=["']\/ResetPassword["']\s+element=\{<(?!LegacyAuthRedirect|Navigate)|window\.location\.(?:href|pathname)\s*=\s*["']\/ResetPassword["']|createPageUrl\(["']ResetPassword["']\)|(?<!_adb)\/reset-password\?token=/,
      message: 'Legacy reset-password route reference found. Use /_adb/reset-password for auth reset flows.'
    }
  ];

  for (const filePath of files) {
    const source = readFileIfExists(filePath);
    if (!source) {
      continue;
    }

    for (const check of checks) {
      if (check.pattern.test(source)) {
        findings.push({
          severity: 'blocker',
          code: check.code,
          file: path.relative(root, filePath),
          message: check.message,
          suggestedFix: 'Rewrite legacy auth routes to canonical /_adb/* paths.'
        });
      }
    }
  }

  return findings;
}

function collectPagesRegistryFindings(root) {
  const findings = [];
  const registryFiles = [
    path.join(root, 'src', 'pages.config.js'),
    path.join(root, 'src', 'pages.config.ts'),
    path.join(root, 'src', 'pages', 'index.jsx'),
    path.join(root, 'src', 'pages', 'index.tsx')
  ];

  for (const filePath of registryFiles) {
    const source = readFileIfExists(filePath);
    if (!source) {
      continue;
    }

    const authKeyPattern = /["'](Setup|Login|ResetPassword)["']\s*:\s*(Setup|Login|ResetPassword)|\b(Setup|Login|ResetPassword)\s*:\s*(Setup|Login|ResetPassword)/;
    if (authKeyPattern.test(source)) {
      findings.push({
        severity: 'blocker',
        code: 'auth-pages-in-registry',
        file: path.relative(root, filePath),
        message: 'Auth pages are present in a page registry map. Keep auth routes explicit and outside PAGES/layout registry.',
        suggestedFix: 'Remove Setup/Login/ResetPassword from PAGES and define explicit /_adb/* routes.'
      });
    }
  }

  return findings;
}

function collectCanonicalRouteFindings({ files }) {
  const findings = [];
  const combined = files
    .map((filePath) => readFileIfExists(filePath) || '')
    .join('\n');

  if (!combined.includes(CANONICAL_AUTH_ROUTES.setup)) {
    findings.push({
      severity: 'blocker',
      code: 'missing-canonical-setup-route',
      file: null,
      message: 'Canonical setup route /_adb/setup is missing.',
      suggestedFix: 'Add explicit auth route /_adb/setup in router configuration.'
    });
  }

  if (!combined.includes(CANONICAL_AUTH_ROUTES.login)) {
    findings.push({
      severity: 'blocker',
      code: 'missing-canonical-login-route',
      file: null,
      message: 'Canonical login route /_adb/login is missing.',
      suggestedFix: 'Add explicit auth route /_adb/login in router configuration.'
    });
  }

  if (!combined.includes(CANONICAL_AUTH_ROUTES.resetPassword)) {
    findings.push({
      severity: 'blocker',
      code: 'missing-canonical-reset-route',
      file: null,
      message: 'Canonical reset route /_adb/reset-password is missing.',
      suggestedFix: 'Add explicit auth route /_adb/reset-password in router configuration.'
    });
  }

  return findings;
}

function collectBaggageWarnings(root) {
  const warnings = [];
  const candidates = [
    {
      file: path.join(root, 'CodeNexusAPI', 'autodeploy.js'),
      message: 'CodeNexus autodeploy generator script exists in app repo.',
      suggestedFix: 'Keep only if this app must be regenerated from base44 in-place; otherwise move generator workflow to central CodeNexus tooling.'
    },
    {
      file: path.join(root, 'CodeNexusAPI', 'setup.js'),
      message: 'Legacy setup orchestration script exists in app repo.',
      suggestedFix: 'Retain only if still used in deployment flow; otherwise remove after smoke tests pass.'
    },
    {
      file: path.join(root, 'CodeNexusAPI', 'setup-app.js'),
      message: 'Legacy app setup script exists in app repo.',
      suggestedFix: 'Retain only if still used in deployment flow; otherwise remove after smoke tests pass.'
    }
  ];

  for (const item of candidates) {
    if (!fs.existsSync(item.file)) {
      continue;
    }

    warnings.push({
      severity: 'warning',
      code: 'generator-baggage-candidate',
      file: path.relative(root, item.file),
      message: item.message,
      suggestedFix: item.suggestedFix
    });
  }

  return warnings;
}

export function analyzeImportCleanFinalize({ projectDir }) {
  const root = path.resolve(projectDir);
  const scopedDirs = [
    path.join(root, 'src'),
    path.join(root, 'CodeNexusAPI')
  ];

  const sourceFiles = [...new Set(scopedDirs.flatMap((dir) => walkSourceFiles(dir)))];

  const blockers = [
    ...collectLegacyRouteFindings({ root, files: sourceFiles }),
    ...collectPagesRegistryFindings(root),
    ...collectCanonicalRouteFindings({ files: sourceFiles })
  ];

  const warnings = collectBaggageWarnings(root);
  const status = blockers.length === 0 ? 'clean' : 'needs-attention';
  const recommendedActions = status === 'clean'
    ? [
      'Runtime clean-finalize checks passed.',
      'Proceed with build/test/deploy validation for cutover.'
    ]
    : [
      'Rewrite legacy auth references to canonical /_adb/* routes.',
      'Remove auth pages from PAGES/layout registry and keep explicit routes.',
      'Re-run: autodeploybase import <project-dir> --clean-finalize'
    ];

  return {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    projectDir: root,
    status,
    canonicalAuthRoutes: CANONICAL_AUTH_ROUTES,
    scannedFiles: sourceFiles.length,
    blockers,
    warnings,
    recommendedActions
  };
}
