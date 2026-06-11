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

function getFileStamp(filePath) {
  if (!fs.existsSync(filePath)) {
    return { exists: false, mtimeMs: null };
  }

  const stat = fs.statSync(filePath);
  return { exists: true, mtimeMs: stat.mtimeMs };
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function isValidGuard(guard) {
  if (guard === 'public' || guard === 'authenticated') {
    return true;
  }

  return typeof guard === 'string' && guard.startsWith('permission:') && guard.length > 'permission:'.length;
}

function isValidRenderMode(mode) {
  return mode === 'auto' || mode === 'ssr' || mode === 'csr';
}

function collectExpectedPlugins(root) {
  const onboarding = readJsonIfExists(path.join(root, '.adb', 'import', 'plugin-onboarding.manifest.json'));
  if (Array.isArray(onboarding?.plugins)) {
    return [...new Set(onboarding.plugins.filter(Boolean))];
  }

  return [];
}

export function getComplianceSourceState(projectDir) {
  const root = path.resolve(projectDir);
  const onboardingPath = path.join(root, '.adb', 'import', 'plugin-onboarding.manifest.json');
  const routesPath = path.join(root, '.adb', 'import', 'plugin-route-declarations.json');
  const renderPath = path.join(root, '.adb', 'import', 'plugin-render-declarations.json');

  return {
    onboarding: getFileStamp(onboardingPath),
    routes: getFileStamp(routesPath),
    render: getFileStamp(renderPath)
  };
}

export function regenerateImportCompliance({ projectDir, outputFile }) {
  const root = path.resolve(projectDir);
  const expectedPlugins = collectExpectedPlugins(root);

  const routeDeclarations = readJsonIfExists(path.join(root, '.adb', 'import', 'plugin-route-declarations.json'));
  const renderDeclarations = readJsonIfExists(path.join(root, '.adb', 'import', 'plugin-render-declarations.json'));

  const violations = [];

  const routePlugins = Array.isArray(routeDeclarations?.plugins) ? routeDeclarations.plugins : [];
  const renderPlugins = Array.isArray(renderDeclarations?.plugins) ? renderDeclarations.plugins : [];

  for (const pluginName of expectedPlugins) {
    const routeEntry = routePlugins.find((item) => item?.name === pluginName);
    if (!routeEntry) {
      violations.push({
        plugin: pluginName,
        code: 'missing-route-declaration',
        message: 'Missing route declaration entry for plugin.'
      });
    } else {
      const routes = Array.isArray(routeEntry.routes) ? routeEntry.routes : [];
      if (routes.length === 0) {
        violations.push({
          plugin: pluginName,
          code: 'missing-routes',
          message: 'No routes declared for plugin.'
        });
      }

      for (const route of routes) {
        const routePath = String(route?.path || '').trim();
        const method = String(route?.method || '').trim().toUpperCase();
        if (!routePath || !method) {
          violations.push({
            plugin: pluginName,
            code: 'invalid-route-shape',
            message: `Invalid route declaration shape: ${JSON.stringify(route)}`
          });
          continue;
        }

        if (!isValidGuard(route.guard)) {
          violations.push({
            plugin: pluginName,
            code: 'invalid-route-guard',
            route: routePath,
            method,
            message: `Route ${method} ${routePath} has invalid guard '${route.guard}'.`
          });
        }
      }
    }

    const renderEntry = renderPlugins.find((item) => item?.name === pluginName);
    if (!renderEntry) {
      violations.push({
        plugin: pluginName,
        code: 'missing-render-declaration',
        message: 'Missing render declaration entry for plugin.'
      });
      continue;
    }

    const components = Array.isArray(renderEntry.components) ? renderEntry.components : [];
    for (const component of components) {
      const componentPath = String(component?.path || '').trim();
      if (!componentPath) {
        violations.push({
          plugin: pluginName,
          code: 'invalid-render-shape',
          message: `Invalid render declaration shape: ${JSON.stringify(component)}`
        });
        continue;
      }

      if (!isValidRenderMode(component.mode)) {
        violations.push({
          plugin: pluginName,
          code: 'invalid-render-mode',
          component: componentPath,
          message: `Component ${componentPath} has invalid mode '${component.mode}'.`
        });
      }
    }
  }

  const report = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    stage: 'phase-3-plugin-onboarding',
    mode: 'declaration-regeneration',
    sourceState: getComplianceSourceState(root),
    pluginCount: expectedPlugins.length,
    status: violations.length === 0 ? 'passed' : 'failed',
    violations
  };

  const reportPath = outputFile
    ? path.resolve(outputFile)
    : path.join(root, '.adb', 'import', 'plugin-guard-compliance.json');
  ensureDir(path.dirname(reportPath));
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

  return {
    reportPath,
    status: report.status,
    violations: report.violations,
    pluginCount: report.pluginCount
  };
}
