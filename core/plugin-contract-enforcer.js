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

function isApiRouteFile(filePath) {
  return /^api\/.+\/route\.(ts|js|tsx|jsx)$/.test(filePath);
}

function extractRouteMethods(content) {
  if (typeof content !== 'string') {
    return ['GET'];
  }

  const methods = new Set();
  const pattern = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b/g;
  let match;
  while ((match = pattern.exec(content)) !== null) {
    methods.add(match[1]);
  }

  if (methods.size === 0) {
    methods.add('GET');
  }

  return Array.from(methods);
}

function routePathFromFile(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  return `/${normalized.replace(/\/route\.(ts|js|tsx|jsx)$/, '')}`;
}

function isRenderableComponentFile(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  const isComponentPath = normalized.startsWith('components/');
  const isAppComponent = normalized.startsWith('app/') || normalized.startsWith('src/app/');
  const isComponentExt = /\.(tsx|jsx)$/.test(normalized);
  return isComponentExt && (isComponentPath || isAppComponent);
}

function normalizeDeclaredPath(value) {
  if (typeof value !== 'string') {
    return '';
  }

  const trimmed = value.trim().replace(/\\/g, '/');
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

function isValidGuard(value) {
  if (value === 'public' || value === 'authenticated') {
    return true;
  }

  return typeof value === 'string' && value.startsWith('permission:') && value.length > 'permission:'.length;
}

function isValidRenderMode(value) {
  return value === 'auto' || value === 'ssr' || value === 'csr';
}

function makeError(violations) {
  const error = new Error(`Plugin contract enforcement failed (${violations.length} issue(s)).`);
  error.code = 'CONTRACT_ENFORCEMENT_FAILED';
  error.details = { violations };
  return error;
}

export function loadContractEnforcement(projectDir) {
  const root = path.resolve(projectDir);

  const routeContract = readJsonIfExists(path.join(root, '.adb/contracts/plugin-route-guard.contract.json'));
  const renderContract = readJsonIfExists(path.join(root, '.adb/contracts/render.contract.json'));
  const routeDeclarations = readJsonIfExists(path.join(root, '.adb/import/plugin-route-declarations.json'));
  const renderDeclarations = readJsonIfExists(path.join(root, '.adb/import/plugin-render-declarations.json'));

  return {
    enabled: Boolean(routeContract || renderContract),
    routeEnabled: Boolean(routeContract),
    renderEnabled: Boolean(renderContract),
    routeDeclarations,
    renderDeclarations
  };
}

export function enforcePluginContracts({ pluginName, pluginFiles, enforcement }) {
  if (!enforcement?.enabled) {
    return;
  }

  const violations = [];
  const files = Array.isArray(pluginFiles) ? pluginFiles : [];

  if (enforcement.routeEnabled) {
    const routeFiles = files.filter((file) => isApiRouteFile(file.path));
    if (routeFiles.length > 0) {
      const declaredPlugins = enforcement.routeDeclarations?.plugins || [];
      const declared = declaredPlugins.find((entry) => entry?.name === pluginName);

      if (!declared) {
        violations.push({ plugin: pluginName, code: 'missing-route-declaration', message: 'Missing route declaration entry.' });
      } else {
        const declaredRoutes = Array.isArray(declared.routes) ? declared.routes : [];
        for (const file of routeFiles) {
          const expectedPath = routePathFromFile(file.path);
          const methods = extractRouteMethods(file.content);
          for (const method of methods) {
            const match = declaredRoutes.find((route) => (
              normalizeDeclaredPath(route.path) === expectedPath
              && String(route.method || '').toUpperCase() === method
            ));

            if (!match) {
              violations.push({
                plugin: pluginName,
                code: 'route-not-declared',
                route: expectedPath,
                method,
                message: `Generated route '${method} ${expectedPath}' is not declared in plugin-route-declarations.`
              });
              continue;
            }

            if (!isValidGuard(match.guard)) {
              violations.push({
                plugin: pluginName,
                code: 'invalid-route-guard',
                route: expectedPath,
                method,
                message: `Generated route '${method} ${expectedPath}' has no valid guard declaration.`
              });
            }
          }
        }
      }
    }
  }

  if (enforcement.renderEnabled) {
    const renderFiles = files.filter((file) => isRenderableComponentFile(file.path));
    if (renderFiles.length > 0) {
      const declaredPlugins = enforcement.renderDeclarations?.plugins || [];
      const declared = declaredPlugins.find((entry) => entry?.name === pluginName);

      if (!declared) {
        violations.push({ plugin: pluginName, code: 'missing-render-declaration', message: 'Missing render declaration entry.' });
      } else {
        const declaredComponents = Array.isArray(declared.components) ? declared.components : [];
        for (const file of renderFiles) {
          const normalizedPath = file.path.replace(/\\/g, '/');
          const match = declaredComponents.find((component) => {
            const declaredPath = String(component?.path || '').replace(/\\/g, '/');
            return declaredPath === normalizedPath;
          });

          if (!match) {
            violations.push({
              plugin: pluginName,
              code: 'render-file-not-declared',
              component: normalizedPath,
              message: `Generated component '${normalizedPath}' is not declared in plugin-render-declarations.`
            });
            continue;
          }

          if (!isValidRenderMode(match.mode)) {
            violations.push({
              plugin: pluginName,
              code: 'invalid-render-mode',
              component: normalizedPath,
              message: `Component '${normalizedPath}' has invalid render mode '${match.mode}'.`
            });
          }
        }
      }
    }
  }

  if (violations.length > 0) {
    throw makeError(violations);
  }
}
