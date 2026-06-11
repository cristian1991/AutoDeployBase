import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

export function detectImportedPackages(srcPath) {
  const importedPackages = new Set();

  function scanDirectory(dirPath) {
    if (!fs.existsSync(dirPath)) return;

    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        scanDirectory(fullPath);
      } else if (entry.isFile() && /\.(jsx?|tsx?)$/.test(entry.name)) {
        try {
          const content = fs.readFileSync(fullPath, 'utf-8');
          const importRegex = /import\s+.*?from\s+['"]([^'"]+)['"]/g;
          const simpleImportRegex = /import\s+['"]([^'"]+)['"]/g;

          let match;
          while ((match = importRegex.exec(content)) !== null) {
            const packageName = match[1];
            if (!packageName.startsWith('.') && !packageName.startsWith('@/')) {
              const baseName = packageName.split('/')[0];
              if (baseName.startsWith('@')) {
                importedPackages.add(packageName.split('/').slice(0, 2).join('/'));
              } else {
                importedPackages.add(baseName);
              }
            }
          }

          while ((match = simpleImportRegex.exec(content)) !== null) {
            const packageName = match[1];
            if (!packageName.startsWith('.') && !packageName.startsWith('@/')) {
              const baseName = packageName.split('/')[0];
              if (baseName.startsWith('@')) {
                importedPackages.add(packageName.split('/').slice(0, 2).join('/'));
              } else {
                importedPackages.add(baseName);
              }
            }
          }
        } catch {
          // skip unreadable files
        }
      }
    }
  }

  scanDirectory(srcPath);
  return Array.from(importedPackages);
}

function commandExists(command) {
  try {
    execSync(process.platform === 'win32' ? `where ${command}` : `command -v ${command}`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function preferredPackageManager() {
  return commandExists('bun') ? 'bun' : 'npm';
}

export function prismaExec(command) {
  return preferredPackageManager() === 'bun' ? `bunx prisma ${command}` : `npx prisma ${command}`;
}

export function updatePackageJsonAndTailwind(projectRoot, log = console.log) {
  log('📦 Updating package.json...');
  const packageJsonPath = path.join(projectRoot, 'package.json');

  let packageJson;
  if (fs.existsSync(packageJsonPath)) {
    packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
  } else {
    log('   ℹ️  No package.json found, creating new one...');
    packageJson = {
      name: 'generated-app',
      private: true,
      version: '0.0.0',
      type: 'module',
      scripts: {},
      dependencies: {},
      devDependencies: {},
    };
  }

  log('🔍 Scanning source files for imported packages...');
  const srcPath = path.join(projectRoot, 'src');
  const detectedPackages = detectImportedPackages(srcPath);
  log(`   Found ${detectedPackages.length} imported packages`);

  const existingDeps = { ...packageJson.dependencies, ...packageJson.devDependencies };
  const fallbackVersions = {
    express: '^5.1.0',
    cors: '^2.8.5',
    '@prisma/client': '^5.22.0',
    '@tanstack/react-query': '^5.90.17',
    bcrypt: '^6.0.0',
    pg: '^8.16.3',
    multer: '^2.0.2',
    dotenv: '^16.4.7',
    nodemailer: '^7.0.12',
    puppeteer: '^24.35.0',
    jsonwebtoken: '^9.0.2',
    passport: '^0.7.0',
    'passport-google-oauth20': '^2.0.0',
    leaflet: '^1.9.4',
    'react-leaflet': '^4.2.1',
    'react-markdown': '^9.0.0',
    'react-quill': '^2.0.0',
    quill: '^2.0.3',
    sweetalert2: '^11.0.0',
    react: '^18.2.0',
    'react-dom': '^18.2.0',
    'react-router-dom': '^6.0.0',
  };

  const requiredDeps = {
    express: existingDeps.express || fallbackVersions.express,
    'express-session': existingDeps['express-session'] || '^1.18.1',
    cors: existingDeps.cors || fallbackVersions.cors,
    '@prisma/client': existingDeps['@prisma/client'] || fallbackVersions['@prisma/client'],
    bcrypt: existingDeps.bcrypt || fallbackVersions.bcrypt,
    pg: existingDeps.pg || fallbackVersions.pg,
    dotenv: existingDeps.dotenv || fallbackVersions.dotenv,
    nodemailer: existingDeps.nodemailer || fallbackVersions.nodemailer,
    puppeteer: existingDeps.puppeteer || fallbackVersions.puppeteer,
    jsonwebtoken: existingDeps.jsonwebtoken || fallbackVersions.jsonwebtoken,
    multer: existingDeps.multer || fallbackVersions.multer,
    passport: existingDeps.passport || fallbackVersions.passport,
    'passport-google-oauth20': existingDeps['passport-google-oauth20'] || fallbackVersions['passport-google-oauth20'],
    '@tanstack/react-query': existingDeps['@tanstack/react-query'] || fallbackVersions['@tanstack/react-query'],
  };

  for (const pkg of detectedPackages) {
    if (existingDeps[pkg]) {
      requiredDeps[pkg] = existingDeps[pkg];
    } else if (fallbackVersions[pkg]) {
      requiredDeps[pkg] = fallbackVersions[pkg];
    } else {
      log(`   ⚠️  No version found for ${pkg}, using "latest"`);
      requiredDeps[pkg] = 'latest';
    }
  }

  const requiredDevDeps = { prisma: '^5.22.0', concurrently: '^9.2.1' };

  let depsAdded = false;
  for (const [pkg, version] of Object.entries(requiredDeps)) {
    if (!packageJson.dependencies[pkg]) {
      packageJson.dependencies[pkg] = version;
      log(`   + Adding dependency: ${pkg}@${version}`);
      depsAdded = true;
    }
  }
  for (const [pkg, version] of Object.entries(requiredDevDeps)) {
    if (!packageJson.devDependencies[pkg]) {
      packageJson.devDependencies[pkg] = version;
      log(`   + Adding devDependency: ${pkg}@${version}`);
      depsAdded = true;
    }
  }

  const requiredScripts = {
    server: 'node server/index-prisma.js',
    seed: 'node server/seed-prisma.js',
    'prisma:generate': 'prisma generate',
    'prisma:migrate': 'prisma migrate dev',
    'prisma:studio': 'prisma studio',
    'db:push': 'prisma db push',
    'db:reset': 'prisma migrate reset',
    'docker:up': 'docker-compose up -d postgres',
    'docker:down': 'docker-compose down',
    'docker:reset': 'docker-compose down -v && docker-compose up -d postgres',
    app: 'concurrently "bun run server" "bun run dev" --names "API,APP" --prefix-colors "blue,green"',
    'dev:all': 'concurrently "bun run server" "bun run dev" --names "API,APP" --prefix-colors "blue,green"',
  };

  let scriptsUpdated = false;
  for (const [script, command] of Object.entries(requiredScripts)) {
    if (packageJson.scripts[script] !== command) {
      packageJson.scripts[script] = command;
      log(`   ✓ Updated script: ${script}`);
      scriptsUpdated = true;
    }
  }

  if (depsAdded || scriptsUpdated) {
    fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n');
    log('   ✓ package.json updated');
    log('\n📥 Installing dependencies...');
    try {
      execSync(preferredPackageManager() === 'bun' ? 'bun install' : 'npm install', { cwd: projectRoot, stdio: 'inherit' });
      log('   ✓ Dependencies installed');
    } catch {
      log('   ⚠️  Dependency install failed, continuing anyway...');
    }
  } else {
    log('   ✓ package.json already up to date');
  }

  log('\n⚙️  Updating Tailwind configuration...');
  const tailwindConfigPath = path.join(projectRoot, 'tailwind.config.js');
  if (fs.existsSync(tailwindConfigPath)) {
    let tailwindConfig = fs.readFileSync(tailwindConfigPath, 'utf-8');
    if (!tailwindConfig.includes('./pages/')) {
      tailwindConfig = tailwindConfig.replace(
        /content:\s*\["\.\/index\.html",\s*"\.\/src\/\*\*\/\*\.{ts,tsx,js,jsx}"\]/,
        `content: [\n      "./index.html",\n      "./src/**/*.{ts,tsx,js,jsx}",\n      "./pages/**/*.{js,jsx}"\n    ]`
      );
      if (!tailwindConfig.includes('./pages/')) {
        tailwindConfig = tailwindConfig.replace(
          /(content:\s*\[\s*[^\]]*"\.\/src\/\*\*\/\*\.{[^}]+}"\s*)/,
          '$1,\n      "./pages/**/*.{js,jsx}"\n    '
        );
      }
      fs.writeFileSync(tailwindConfigPath, tailwindConfig);
      log('   ✓ Added pages folder to Tailwind content paths');
    } else {
      log('   ✓ Tailwind config already includes pages folder');
    }
  } else {
    log('   ⚠️  tailwind.config.js not found, skipping...');
  }
}
