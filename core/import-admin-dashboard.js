import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeFile(filePath, content, force = false) {
  if (fs.existsSync(filePath) && !force) {
    return false;
  }

  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content);
  return true;
}

function loadTemplate(relativePath) {
  const templatePath = path.join(__dirname, 'templates', 'import-admin-dashboard', relativePath);
  return fs.readFileSync(templatePath, 'utf8');
}

function findCodeNexusEntry(root) {
  const candidates = [
    path.join(root, 'CodeNexusAPI', 'server', 'index-prisma.js'),
    path.join(root, 'CodeNexusAPI', 'server', 'index.js'),
    path.join(root, 'server', 'index.js')
  ];

  return candidates.find((filePath) => fs.existsSync(filePath)) || null;
}

function detectBackendModuleMode(root) {
  const candidates = [
    path.join(root, 'package.json'),
    path.join(root, 'CodeNexusAPI', 'package.json')
  ];

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) {
      continue;
    }

    try {
      const pkg = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (pkg?.type === 'module') {
        return 'esm';
      }
    } catch {
      // ignore malformed package files and continue
    }
  }

  return 'cjs';
}

function appendWiringIfMissing(entryPath, moduleMode = 'cjs') {
  if (!entryPath || !fs.existsSync(entryPath)) {
    return { changed: false, reason: 'entry-not-found' };
  }

  const marker = 'ADB_ADMIN_MARKETPLACE_ROUTES';
  const importMarker = 'ADB_ADMIN_MARKETPLACE_IMPORTS';
  const content = fs.readFileSync(entryPath, 'utf8');
  if (content.includes(marker) || content.includes(importMarker)) {
    return { changed: false, reason: 'already-wired' };
  }

  const anchor = 'const app = express();';
  if (!content.includes(anchor)) {
    return { changed: false, reason: 'anchor-not-found' };
  }

  if (moduleMode === 'esm') {
    const importBlock = [
      '// ADB_ADMIN_MARKETPLACE_IMPORTS',
      "import adbMarketplaceRoutes from './routes/adb-marketplace.routes.js';",
      "import adbPluginManagerRoutes from './routes/adb-plugin-manager.routes.js';"
    ].join('\n');
    const routesBlock = [
      '// ADB_ADMIN_MARKETPLACE_ROUTES',
      "app.use('/api/admin/plugins/marketplace', adbMarketplaceRoutes);",
      "app.use('/api/admin/plugins/installed', adbPluginManagerRoutes);"
    ].join('\n');

    let withImports = content;
    const importMatches = [...content.matchAll(/^import\s.+;\s*$/gm)];
    if (importMatches.length > 0) {
      const lastImport = importMatches[importMatches.length - 1];
      const insertAt = (lastImport.index || 0) + lastImport[0].length;
      withImports = `${content.slice(0, insertAt)}\n${importBlock}${content.slice(insertAt)}`;
    } else {
      withImports = `${importBlock}\n${content}`;
    }

    const next = withImports.replace(anchor, `${anchor}\n${routesBlock}`);
    fs.writeFileSync(entryPath, next);
    return { changed: true, reason: 'wired' };
  }

  const block = [
    '// ADB_ADMIN_MARKETPLACE_ROUTES',
    "const adbMarketplaceRoutes = require('./routes/adb-marketplace.routes');",
    "const adbPluginManagerRoutes = require('./routes/adb-plugin-manager.routes');",
    "app.use('/api/admin/plugins/marketplace', adbMarketplaceRoutes);",
    "app.use('/api/admin/plugins/installed', adbPluginManagerRoutes);"
  ].join('\n');

  const next = content.replace(anchor, `${anchor}\n${block}`);
  fs.writeFileSync(entryPath, next);
  return { changed: true, reason: 'wired' };
}

// Frontend/admin scaffold content is file-backed under
// core/templates/import-admin-dashboard/**/*.tpl

function getBackendMarketplaceRoute(moduleMode = 'cjs') {
  if (moduleMode === 'esm') {
    return loadTemplate(path.join('backend', 'adb-marketplace.routes.esm.js.tpl'));
  }
  return loadTemplate(path.join('backend', 'adb-marketplace.routes.cjs.js.tpl'));
}

function getBackendInstallRoute(moduleMode = 'cjs') {
  if (moduleMode === 'esm') {
    return loadTemplate(path.join('backend', 'adb-plugin-manager.routes.esm.js.tpl'));
  }
  return loadTemplate(path.join('backend', 'adb-plugin-manager.routes.cjs.js.tpl'));
}

export function bootstrapReactAdminMarketplace({ projectDir, force = false }) {
  const root = path.resolve(projectDir);
  const moduleMode = detectBackendModuleMode(root);
  const written = [];
  const skipped = [];
  const warnings = [];

  const files = [
    [path.join(root, 'src', 'admin', 'ADBAdminDashboard.tsx'), loadTemplate('ADBAdminDashboard.tsx.tpl')],
    [path.join(root, 'src', 'admin', 'lib', 'adb-env.ts'), loadTemplate(path.join('lib', 'adb-env.ts.tpl'))],
    [path.join(root, 'src', 'admin', 'dashboard', 'Sidebar.tsx'), loadTemplate(path.join('dashboard', 'Sidebar.tsx.tpl'))],
    [path.join(root, 'src', 'admin', 'dashboard', 'DashboardHeader.tsx'), loadTemplate(path.join('dashboard', 'DashboardHeader.tsx.tpl'))],
    [path.join(root, 'src', 'admin', 'dashboard', 'panels.tsx'), loadTemplate(path.join('dashboard', 'panels.tsx.tpl'))],
    [path.join(root, 'src', 'admin', 'plugins', 'ADBMarketplacePage.tsx'), loadTemplate('ADBMarketplacePage.tsx.tpl')],
    [path.join(root, 'src', 'admin', 'plugins', 'README.md'), loadTemplate('README.md.tpl')],
    [path.join(root, 'CodeNexusAPI', 'server', 'routes', 'adb-marketplace.routes.js'), getBackendMarketplaceRoute(moduleMode)],
    [path.join(root, 'CodeNexusAPI', 'server', 'routes', 'adb-plugin-manager.routes.js'), getBackendInstallRoute(moduleMode)]
  ];

  for (const [filePath, content] of files) {
    const created = writeFile(filePath, `${content.trim()}\n`, force);
    if (created) {
      written.push(filePath);
    } else {
      skipped.push(filePath);
    }
  }

  const entryPath = findCodeNexusEntry(root);
  const wireResult = appendWiringIfMissing(entryPath, moduleMode);
  if (!wireResult.changed && wireResult.reason !== 'already-wired') {
    warnings.push(`Could not auto-wire backend routes (${wireResult.reason}).`);
  }

  const reportPath = path.join(root, '.adb', 'admin-dashboard', 'bootstrap.report.json');
  ensureDir(path.dirname(reportPath));
  fs.writeFileSync(
    reportPath,
    JSON.stringify(
      {
        createdAt: new Date().toISOString(),
        written: written.map((filePath) => path.relative(root, filePath)),
        skipped: skipped.map((filePath) => path.relative(root, filePath)),
        warnings
      },
      null,
      2
    )
  );

  return { reportPath, written, skipped, warnings };
}
