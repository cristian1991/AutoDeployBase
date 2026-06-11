import path from 'path';
import { repairContractDeclarations } from './import-repair.js';
import { regenerateImportCompliance } from './import-compliance.js';
import { verifyImportState } from './import-verify.js';
import { syncReactBridgePlanFromVerify } from './import-bridge-plan.js';

export function runImportAutoHeal({ projectDir, plugins = [], repairFile, complianceFile, expectedFramework = 'next', bridgePlanFile }) {
  const root = path.resolve(projectDir);

  const repair = repairContractDeclarations({
    projectDir: root,
    plugins,
    reportFile: repairFile
  });

  const compliance = regenerateImportCompliance({
    projectDir: root,
    outputFile: complianceFile
  });

  const bridgeSync = expectedFramework === 'react'
    ? syncReactBridgePlanFromVerify({ projectDir: root, bridgePlanFile })
    : null;

  const verify = verifyImportState({
    projectDir: root,
    expectedFramework,
    enforceStrict: true
  });

  return {
    status: verify.status === 'ready' ? 'healed' : 'needs-attention',
    repair,
    compliance,
    bridgeSync,
    verify
  };
}
