import fs from 'fs';
import path from 'path';
import { verifyReactBridgePlan } from './import-bridge-plan.js';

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

function readVerifyState(projectRoot) {
  const verifyPath = path.join(projectRoot, '.adb', 'import', 'plugin-guard-compliance.json');
  return readJsonIfExists(verifyPath);
}

export function createCutoverChecklist({ projectDir, verifyReport, expectedFramework = 'next', bridgePlanFile }) {
  const root = path.resolve(projectDir);
  const compliance = readVerifyState(root);
  const ready = verifyReport?.status === 'ready';
  const isReactLane = expectedFramework === 'react';
  const bridgeVerify = isReactLane
    ? verifyReactBridgePlan({ projectDir: root, bridgePlanFile })
    : null;

  const blockers = [];
  if (!ready) {
    blockers.push('Import verify status is not ready. Resolve verify blockers before cutover.');
  }

  if (!compliance) {
    blockers.push('Plugin guard compliance artifact missing. Run phase-3 apply and verify again.');
  } else if (compliance.status !== 'passed') {
    blockers.push('Plugin guard compliance is not passed. Fix declarations before cutover.');
  }

  if (isReactLane && bridgeVerify?.status !== 'ready') {
    blockers.push('React bridge plan is not ready. Complete bridge mappings and re-run --verify-bridge-plan before cutover.');
  }

  const checklist = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    projectDir: root,
    status: blockers.length === 0 ? 'ready-for-cutover' : 'blocked',
    blockers,
    bridgePlanVerification: bridgeVerify
      ? {
        status: bridgeVerify.status,
        readinessScore: bridgeVerify.readinessScore,
        blockers: bridgeVerify.blockers,
        warnings: bridgeVerify.warnings,
        bridgePlanFile: bridgeVerify.bridgePlanFile
      }
      : null,
    stages: [
      {
        id: 'cutover-preflight',
        title: 'Preflight',
        items: [
          'Confirm import verify status is ready and blockers are zero.',
          'Confirm plugin guard compliance status is passed.',
          'Freeze deploy window and announce migration scope.'
        ],
        rollback: 'Abort cutover and continue running previous stable release if preflight fails.'
      },
      {
        id: 'cutover-canary',
        title: 'Canary Rollout',
        items: [
          'Deploy adapter-enabled build to canary target.',
          'Run smoke tests for auth, API, and key user paths.',
          'Monitor error rate, latency, and auth/session anomalies for 15-30 minutes.'
        ],
        rollback: 'Route canary traffic back to stable release and revert canary artifact.'
      },
      {
        id: 'cutover-promotion',
        title: 'Promotion',
        items: [
          'Promote canary artifact to primary rollout target.',
          'Run full post-promotion validation suite and audit logs.',
          'Capture migration completion record and final verification report.'
        ],
        rollback: 'Re-route production traffic to stable release and execute rollback runbook.'
      }
    ],
    runbookRefs: [
      '.adb/import/plugin-guard-compliance.json',
      '.adb/import/plugin-onboarding.manifest.json',
      '.adb/import/manifest.json',
      ...(bridgeVerify ? [path.relative(root, bridgeVerify.bridgePlanFile)] : [])
    ]
  };

  const markdown = [
    '# ADB Import Cutover Checklist',
    '',
    `- Status: ${checklist.status}`,
    `- Generated: ${checklist.generatedAt}`,
    ...(checklist.bridgePlanVerification
      ? [
        `- React Bridge Plan: ${checklist.bridgePlanVerification.status}`,
        `- React Bridge Plan Readiness: ${checklist.bridgePlanVerification.readinessScore}/100`
      ]
      : []),
    '',
    '## Blockers',
    ...(checklist.blockers.length > 0 ? checklist.blockers.map((item) => `- ${item}`) : ['- none']),
    '',
    ...checklist.stages.flatMap((stage) => [
      `## ${stage.title}`,
      ...stage.items.map((item) => `- [ ] ${item}`),
      `- Rollback: ${stage.rollback}`,
      ''
    ])
  ].join('\n');

  return { checklist, markdown };
}
