import fs from 'fs';
import path from 'path';

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    return readJson(filePath);
  } catch {
    return null;
  }
}

function ensureParent(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function ensurePluginRouteEntry(doc, pluginName) {
  if (!Array.isArray(doc.plugins)) {
    doc.plugins = [];
  }

  let entry = doc.plugins.find((item) => item?.name === pluginName);
  if (!entry) {
    entry = { name: pluginName, routes: [] };
    doc.plugins.push(entry);
  }

  if (!Array.isArray(entry.routes)) {
    entry.routes = [];
  }

  return entry;
}

function ensurePluginRenderEntry(doc, pluginName) {
  if (!Array.isArray(doc.plugins)) {
    doc.plugins = [];
  }

  let entry = doc.plugins.find((item) => item?.name === pluginName);
  if (!entry) {
    entry = { name: pluginName, components: [] };
    doc.plugins.push(entry);
  }

  if (!Array.isArray(entry.components)) {
    entry.components = [];
  }

  return entry;
}

export function repairContractDeclarations({ projectDir, plugins = [], reportFile }) {
  const root = path.resolve(projectDir);
  const reportPath = reportFile
    ? path.resolve(reportFile)
    : path.join(root, '.adb', 'import', 'contract-enforcement.report.json');

  if (!fs.existsSync(reportPath)) {
    throw new Error(`Enforcement report not found: ${reportPath}`);
  }

  const report = readJson(reportPath);
  const violations = Array.isArray(report.violations) ? report.violations : [];
  const pluginFilter = new Set((plugins || []).filter(Boolean));
  const filteredViolations = pluginFilter.size > 0
    ? violations.filter((item) => pluginFilter.has(item.plugin))
    : violations;

  const routePath = path.join(root, '.adb', 'import', 'plugin-route-declarations.json');
  const renderPath = path.join(root, '.adb', 'import', 'plugin-render-declarations.json');

  const routeDoc = readJsonIfExists(routePath) || {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    plugins: []
  };

  const renderDoc = readJsonIfExists(renderPath) || {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    modes: ['auto', 'ssr', 'csr'],
    plugins: []
  };

  let changedRoutes = 0;
  let changedRender = 0;

  for (const pluginName of pluginFilter) {
    const routeEntry = ensurePluginRouteEntry(routeDoc, pluginName);
    if (!Array.isArray(routeEntry.routes)) {
      routeEntry.routes = [];
      changedRoutes += 1;
    }

    const renderEntry = ensurePluginRenderEntry(renderDoc, pluginName);
    if (!Array.isArray(renderEntry.components)) {
      renderEntry.components = [];
      changedRender += 1;
    }
  }

  for (const violation of filteredViolations) {
    const pluginName = violation.plugin;
    if (!pluginName) {
      continue;
    }

    if (
      violation.code === 'missing-route-declaration'
      || violation.code === 'route-not-declared'
      || violation.code === 'invalid-route-guard'
    ) {
      const entry = ensurePluginRouteEntry(routeDoc, pluginName);
      const route = String(violation.route || '').trim();
      const method = String(violation.method || 'GET').toUpperCase();

      if (route) {
        const existing = entry.routes.find((item) => (
          String(item.path || '').trim() === route
          && String(item.method || '').toUpperCase() === method
        ));

        if (!existing) {
          entry.routes.push({ path: route, method, guard: 'authenticated' });
          changedRoutes += 1;
        } else if (!existing.guard || typeof existing.guard !== 'string') {
          existing.guard = 'authenticated';
          changedRoutes += 1;
        }
      }
    }

    if (
      violation.code === 'missing-render-declaration'
      || violation.code === 'render-file-not-declared'
      || violation.code === 'invalid-render-mode'
    ) {
      const entry = ensurePluginRenderEntry(renderDoc, pluginName);
      const component = String(violation.component || '').trim();

      if (component) {
        const existing = entry.components.find((item) => String(item.path || '').trim() === component);
        if (!existing) {
          entry.components.push({ path: component, mode: 'auto' });
          changedRender += 1;
        } else if (!['auto', 'ssr', 'csr'].includes(existing.mode)) {
          existing.mode = 'auto';
          changedRender += 1;
        }
      }
    }
  }

  ensureParent(routePath);
  ensureParent(renderPath);
  fs.writeFileSync(routePath, `${JSON.stringify(routeDoc, null, 2)}\n`);
  fs.writeFileSync(renderPath, `${JSON.stringify(renderDoc, null, 2)}\n`);

  return {
    routePath,
    renderPath,
    changedRoutes,
    changedRender,
    repairedViolations: filteredViolations.length
  };
}
