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

function hasAnyFile(projectDir, relativePaths) {
  return relativePaths.some((relPath) => fs.existsSync(path.join(projectDir, relPath)));
}

function listExistingFiles(projectDir, relativePaths) {
  return relativePaths.filter((relPath) => fs.existsSync(path.join(projectDir, relPath)));
}

export function auditExistingProject({ projectDir, from = 'auto' }) {
  const absoluteDir = path.resolve(projectDir);
  const packageJsonPath = path.join(absoluteDir, 'package.json');
  const packageJson = readJsonIfExists(packageJsonPath);
  const dependencies = {
    ...(packageJson?.dependencies || {}),
    ...(packageJson?.devDependencies || {})
  };

  const hasNext = Boolean(dependencies.next || hasAnyFile(absoluteDir, ['next.config.js', 'next.config.mjs', 'next.config.ts']));
  const hasReact = Boolean(dependencies.react || dependencies['react-dom']);
  const hasVite = Boolean(dependencies.vite || hasAnyFile(absoluteDir, ['vite.config.js', 'vite.config.ts', 'vite.config.mjs']));
  const schemaSignals = {
    prisma: hasAnyFile(absoluteDir, ['prisma/schema.prisma']) || Boolean(dependencies.prisma || dependencies['@prisma/client']),
    drizzle: hasAnyFile(absoluteDir, ['drizzle.config.ts', 'drizzle.config.js', 'drizzle.config.mjs']) || Boolean(dependencies['drizzle-orm']),
    typeorm: hasAnyFile(absoluteDir, ['ormconfig.js', 'ormconfig.ts', 'typeorm.config.ts', 'typeorm.config.js']) || Boolean(dependencies.typeorm)
  };
  const hasSchemaSignal = Object.values(schemaSignals).some(Boolean);

  const framework = from === 'auto'
    ? (hasNext ? 'next' : (hasReact && hasVite ? 'react' : 'unknown'))
    : from;

  const signals = {
    packageJson: Boolean(packageJson),
    framework,
    packageManager: hasAnyFile(absoluteDir, ['bun.lock', 'bun.lockb'])
      ? 'bun'
      : hasAnyFile(absoluteDir, ['pnpm-lock.yaml'])
        ? 'pnpm'
        : hasAnyFile(absoluteDir, ['yarn.lock'])
          ? 'yarn'
          : hasAnyFile(absoluteDir, ['package-lock.json'])
            ? 'npm'
            : 'unknown',
    nextConfigFiles: listExistingFiles(absoluteDir, ['next.config.js', 'next.config.mjs', 'next.config.ts']),
    viteConfigFiles: listExistingFiles(absoluteDir, ['vite.config.js', 'vite.config.ts', 'vite.config.mjs']),
    appRouter: fs.existsSync(path.join(absoluteDir, 'app')) || fs.existsSync(path.join(absoluteDir, 'src', 'app')),
    pagesRouter: fs.existsSync(path.join(absoluteDir, 'pages')) || fs.existsSync(path.join(absoluteDir, 'src', 'pages')),
    appApiRoutes: fs.existsSync(path.join(absoluteDir, 'app', 'api')) || fs.existsSync(path.join(absoluteDir, 'src', 'app', 'api')),
    pagesApiRoutes: fs.existsSync(path.join(absoluteDir, 'pages', 'api')) || fs.existsSync(path.join(absoluteDir, 'src', 'pages', 'api')),
    middleware: hasAnyFile(absoluteDir, ['middleware.ts', 'middleware.js', 'src/middleware.ts', 'src/middleware.js']),
    typescript: hasAnyFile(absoluteDir, ['tsconfig.json']),
    tailwind: hasAnyFile(absoluteDir, ['tailwind.config.js', 'tailwind.config.cjs', 'tailwind.config.ts']),
    prisma: schemaSignals.prisma,
    schemaSignals,
    docker: hasAnyFile(absoluteDir, ['Dockerfile', 'docker-compose.yml', 'docker-compose.yaml']),
    ci: hasAnyFile(absoluteDir, ['.github/workflows', '.gitlab-ci.yml']),
    authSignals: {
      nextAuth: Boolean(dependencies['next-auth']),
      authJs: Boolean(dependencies['@auth/core'] || dependencies['@auth/nextjs'])
    },
    scripts: packageJson?.scripts || {}
  };

  const blockers = [];
  const warnings = [];
  const recommendations = [];

  if (!signals.packageJson) {
    blockers.push('No package.json found. Import requires a JavaScript/TypeScript project root.');
  }

  if (!['next', 'react'].includes(framework)) {
    blockers.push(`Framework '${framework}' is not supported by this import lane yet (current lanes: next, react).`);
  }

  if (framework === 'next' && !signals.appRouter && !signals.pagesRouter) {
    warnings.push('No Next.js app/pages router directories detected; custom structure may require manual adapter mapping.');
  }

  if (framework === 'react' && signals.viteConfigFiles.length === 0) {
    warnings.push('No Vite config detected for React lane; verify project build/runtime assumptions before apply phases.');
  }

  if (!signals.appApiRoutes && !signals.pagesApiRoutes) {
    warnings.push('No API routes detected. Plugin backend features may require route adapter bootstrap.');
  }

  if (signals.authSignals.nextAuth || signals.authSignals.authJs) {
    warnings.push('Auth stack detected. Plan explicit session-context bridge before enabling auth-dependent plugins.');
  }

  if (!hasSchemaSignal) {
    warnings.push('No schema tooling detected (Prisma/Drizzle/TypeORM). Data plugin migration may need adapter setup for your database layer.');
  }

  if (framework === 'react' && hasSchemaSignal && !signals.appApiRoutes && !signals.pagesApiRoutes) {
    warnings.push('Schema tooling detected without local API routes. Confirm React adapter bridges point to your backend schema/API service.');
  }

  recommendations.push('Run import in audit-only mode first and review blockers/warnings before applying transforms.');
  recommendations.push('Introduce ADB route guard contract (`public` | `authenticated` | `permission:*`) before enabling backend-heavy plugins.');
  recommendations.push('Keep existing app code in-place and layer ADB adapters/contracts non-destructively.');
  recommendations.push('Adopt Bun at root control-plane first; keep framework runtime exceptions explicit until parity is proven.');

  const readinessScore = Math.max(
    0,
    100 - blockers.length * 40 - warnings.length * 8
  );

  return {
    projectDir: absoluteDir,
    detectedAt: new Date().toISOString(),
    from,
    framework,
    readinessScore,
    blockers,
    warnings,
    recommendations,
    signals
  };
}

export function createImportPlan(report) {
  const hasBlockers = report.blockers.length > 0;
  const isSupportedLane = ['next', 'react'].includes(report.framework);

  return {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    mode: 'staged-non-destructive',
    source: {
      projectDir: report.projectDir,
      framework: report.framework,
      from: report.from,
      readinessScore: report.readinessScore
    },
    summary: {
      blockers: report.blockers,
      warnings: report.warnings,
      recommendationCount: report.recommendations.length,
      importReady: !hasBlockers && isSupportedLane
    },
    stages: [
      {
        id: 'stage-0-audit-lock',
        title: 'Audit and Baseline Lock',
        objective: 'Freeze baseline state and verify import preconditions before any change.',
        actions: [
          'Commit current repository state and capture current deploy/build artifacts.',
          'Run autodeploybase import in audit mode and persist report artifact.',
          `Confirm framework lane is '${report.framework}' and review blockers/warnings with team.`
        ],
        verification: [
          'Audit report exists and is reviewed by the team.',
          'No unresolved blockers remain for planned stage scope.'
        ],
        rollbackPoint: {
          strategy: 'git-tag-or-commit',
          marker: 'pre-adb-import-stage-0',
          instructions: 'Reset to pre-import baseline commit/tag if later stages fail.'
        }
      },
      {
        id: 'stage-1-bun-runtime-alignment',
        title: 'Bun Runtime Alignment',
        objective: 'Align install/run workflow to Bun-first control plane without app rewrites.',
        actions: [
          'Generate and commit bun.lock using bun install.',
          'Shift root CI/control scripts to bun install/bun run where safe.',
          'Keep framework runtime exceptions explicit until parity is verified.'
        ],
        verification: [
          'Root lint/test/docs checks pass under Bun lane.',
          'CI root jobs execute with Bun and produce expected artifacts.'
        ],
        rollbackPoint: {
          strategy: 'revert-commit-range',
          marker: 'post-stage-1-commit-sha',
          instructions: 'Revert stage-1 commit range if Bun lane causes regressions.'
        }
      },
      {
        id: 'stage-2-adapter-seams',
        title: 'Adapter Seam Bootstrap',
        objective: 'Introduce ADB contracts and adapter seams without replacing existing app code.',
        actions: [
          'Create route guard contract surface: public, authenticated, permission:*.',
          'Add framework adapter boundary for route/auth/data mapping.',
          'Generate import manifest describing ADB-managed vs app-owned zones.'
        ],
        verification: [
          'No non-managed files are overwritten by generated artifacts.',
          'Existing app routes still resolve and baseline smoke checks pass.'
        ],
        rollbackPoint: {
          strategy: 'revert-stage-2-only',
          marker: 'post-stage-2-commit-sha',
          instructions: 'Revert only stage-2 seam commits to restore pre-seam app state.'
        }
      },
      {
        id: 'stage-3-plugin-contract-onboarding',
        title: 'Plugin Contract Onboarding',
        objective: 'Enable ADB plugins via contracts and adapter mapping incrementally.',
        actions: [
          'Enable low-risk plugins first (non-critical features) and verify route guards.',
          'Add auth/session bridge for auth-dependent plugins if auth stack exists.',
          'Add per-plugin verification gates and rollback notes before enabling the next plugin.'
        ],
        verification: [
          'Enabled plugin routes conform to contract guard requirements.',
          'No auth/RBAC regression against baseline behavior.'
        ],
        rollbackPoint: {
          strategy: 'plugin-by-plugin-revert',
          marker: 'per-plugin-enable-commit-sha',
          instructions: 'Revert individual plugin onboarding commit if plugin-specific regression occurs.'
        }
      },
      {
        id: 'stage-4-cutover-readiness',
        title: 'Cutover Readiness and Promotion',
        objective: 'Validate parity and prepare controlled rollout.',
        actions: [
          'Run full integration/regression checks against baseline.',
          'Prepare canary or staged rollout plan and operational runbook.',
          'Promote when parity and rollback readiness are both verified.'
        ],
        verification: [
          'Deployment, API, and key user flows match baseline acceptance criteria.',
          'Rollback runbook is tested and executable.'
        ],
        rollbackPoint: {
          strategy: 'traffic-or-release-rollback',
          marker: 'release-candidate-tag',
          instructions: 'Route traffic back to previous stable release if cutover validation fails.'
        }
      }
    ],
    nextActions: hasBlockers
      ? ['Resolve blockers listed in summary.blockers before executing stage 1 or later.']
      : ['Proceed with stage 1 after baseline lock and team sign-off.']
  };
}
