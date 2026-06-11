import fs from 'fs';
import path from 'path';
import { getComplianceSourceState } from './import-compliance.js';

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

function checkExists(projectRoot, relativePath) {
  const absolutePath = path.join(projectRoot, relativePath);

  return {
    relativePath,
    absolutePath,
    exists: fs.existsSync(absolutePath)
  };
}

export function verifyImportState({ projectDir, expectedFramework = 'next', enforceStrict = false }) {
  const root = path.resolve(projectDir);
  const adapter = ['next', 'react'].includes(expectedFramework) ? expectedFramework : 'next';

  const requiredFiles = [
    '.adb/import/manifest.json',
    '.adb/contracts/route-guard.contract.json',
    '.adb/contracts/framework-adapter.contract.json',
    `.adb/adapters/${adapter}/route-bridge.stub.ts`,
    `.adb/adapters/${adapter}/auth-bridge.stub.ts`,
    `.adb/adapters/${adapter}/data-bridge.stub.ts`,
    ...(adapter === 'react' ? ['.adb/adapters/react/backend-bridge.checklist.md'] : []),
    '.adb/contracts/render.contract.json',
    '.adb/contracts/plugin-route-guard.contract.json',
    '.adb/import/plugin-onboarding.manifest.json',
    '.adb/import/plugin-route-declarations.json',
    '.adb/import/plugin-render-declarations.json',
    '.adb/import/plugin-guard-compliance.json'
  ];

  const checks = requiredFiles.map((relativePath) => checkExists(root, relativePath));
  const missing = checks.filter((item) => !item.exists).map((item) => item.relativePath);

  const manifest = readJsonIfExists(path.join(root, '.adb/import/manifest.json'));
  const compliance = readJsonIfExists(path.join(root, '.adb/import/plugin-guard-compliance.json'));

  const warnings = [];
  const blockers = [];

  if (!manifest) {
    blockers.push('Import manifest missing or invalid JSON (.adb/import/manifest.json).');
  } else if (manifest.sourceFramework !== expectedFramework) {
    warnings.push(
      `Manifest sourceFramework is '${manifest.sourceFramework}', expected '${expectedFramework}' for current lane.`
    );
  }

  if (!compliance) {
    blockers.push('Plugin guard compliance report missing or invalid JSON (.adb/import/plugin-guard-compliance.json).');
  } else if (compliance.status !== 'passed') {
    blockers.push('Plugin guard compliance status is not passed.');
  }

  if (enforceStrict && compliance) {
    const currentSourceState = getComplianceSourceState(root);
    const reportedSourceState = compliance.sourceState;

    if (!reportedSourceState) {
      blockers.push('Compliance report missing sourceState metadata. Regenerate compliance before strict verify.');
    } else {
      const fields = ['onboarding', 'routes', 'render'];
      for (const field of fields) {
        const current = currentSourceState[field];
        const reported = reportedSourceState[field];
        const mismatch = !reported
          || reported.exists !== current.exists
          || (reported.mtimeMs !== current.mtimeMs);

        if (mismatch) {
          blockers.push(`Compliance source state is stale for '${field}'. Regenerate compliance before strict verify.`);
        }
      }
    }
  }

  if (missing.length > 0) {
    blockers.push(`Missing required import artifacts (${missing.length}).`);
  }

  const readinessScore = Math.max(0, 100 - blockers.length * 30 - warnings.length * 8);
  const suggestions = blockers.length === 0
    ? ['Import artifacts verified. Proceed to staged cutover validation and deployment parity checks.']
    : [
      `Run import apply phases for '${adapter}' lane to scaffold missing artifacts (phase 1/2/3).`,
      'Fix plugin route guard declarations and rerun phase-3 compliance.',
      `Re-run import verify with --from ${adapter} after resolving blockers.`
    ];

  return {
    schemaVersion: '1.0',
    verifiedAt: new Date().toISOString(),
    projectDir: root,
    expectedFramework,
    enforceStrict,
    readinessScore,
    status: blockers.length === 0 ? 'ready' : 'not-ready',
    blockers,
    warnings,
    checks,
    suggestions
  };
}
