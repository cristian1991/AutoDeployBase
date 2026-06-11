import fs from 'fs';
import path from 'path';
import { verifyImportState } from './import-verify.js';

function detectFramework(root) {
  const manifestPath = path.join(root, '.adb', 'import', 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (manifest?.sourceFramework) {
        return manifest.sourceFramework;
      }
    } catch {
      // ignore and continue
    }
  }

  const packageJsonPath = path.join(root, 'package.json');
  if (fs.existsSync(packageJsonPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps.next || exists(root, 'next.config.js') || exists(root, 'next.config.mjs') || exists(root, 'next.config.ts')) {
        return 'next';
      }

      if ((deps.react || deps['react-dom']) && (deps.vite || exists(root, 'vite.config.js') || exists(root, 'vite.config.ts') || exists(root, 'vite.config.mjs'))) {
        return 'react';
      }
    } catch {
      // ignore
    }
  }

  return 'next';
}

function exists(projectDir, relativePath) {
  return fs.existsSync(path.join(projectDir, relativePath));
}

export function diagnoseImportPath({ projectDir }) {
  const root = path.resolve(projectDir);
  const framework = detectFramework(root);
  const adapter = framework;
  const commands = [];
  const findings = [];
  const reactBridgeChecklistPath = '.adb/adapters/react/backend-bridge.checklist.md';

  const hasPhase1 = exists(root, '.adb/import/manifest.json')
    && exists(root, '.adb/contracts/route-guard.contract.json')
    && exists(root, '.adb/contracts/framework-adapter.contract.json');
  const hasPhase2Core = exists(root, `.adb/adapters/${adapter}/route-bridge.stub.ts`)
    && exists(root, `.adb/adapters/${adapter}/auth-bridge.stub.ts`)
    && exists(root, `.adb/adapters/${adapter}/data-bridge.stub.ts`)
    && exists(root, '.adb/contracts/render.contract.json');
  const hasPhase2 = framework === 'react'
    ? (hasPhase2Core && exists(root, reactBridgeChecklistPath))
    : hasPhase2Core;
  const hasPhase3 = exists(root, '.adb/contracts/plugin-route-guard.contract.json')
    && exists(root, '.adb/import/plugin-onboarding.manifest.json')
    && exists(root, '.adb/import/plugin-route-declarations.json')
    && exists(root, '.adb/import/plugin-render-declarations.json');

  if (!hasPhase1) {
    findings.push('Phase-1 seam artifacts are missing.');
    commands.push(`autodeploybase import . --from ${framework} --apply --phase 1`);
  }

  if (!hasPhase2) {
    findings.push('Phase-2 adapter stubs are missing.');
    commands.push(`autodeploybase import . --from ${framework} --apply --phase 2`);
  }

  if (!hasPhase3) {
    findings.push('Phase-3 plugin onboarding artifacts are missing.');
    commands.push(`autodeploybase import . --from ${framework} --apply --phase 3 --plugins <plugin-names>`);
  }

  if (framework === 'react') {
    findings.push('React/Vite lane expects API/auth/data bridges to backend services; keep DB/schema execution server-side.');
    commands.push('autodeploybase import . --from react --write-bridge-plan');
    if (!exists(root, reactBridgeChecklistPath)) {
      findings.push('React backend bridge checklist is missing. Re-run phase 2 to scaffold checklist guidance.');
      commands.push('autodeploybase import . --from react --apply --phase 2');
    }
  }

  const hasEnforcementReport = exists(root, '.adb/import/contract-enforcement.report.json');
  if (hasEnforcementReport) {
    findings.push('Contract enforcement report detected; declarations may be stale/incomplete.');
    commands.push('autodeploybase import . --auto-heal --plugins <plugin-names>');
  } else {
    if (hasPhase3) {
      commands.push('autodeploybase import . --regenerate-compliance');
    }
    commands.push('autodeploybase import . --verify --enforce-strict');
  }

  const verify = verifyImportState({
    projectDir: root,
    expectedFramework: framework,
    enforceStrict: true
  });

  const status = verify.status === 'ready' ? 'ready' : 'needs-attention';

  return {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    projectDir: root,
    framework,
    status,
    findings,
    verify,
    recommendedCommands: [...new Set(commands)]
  };
}
