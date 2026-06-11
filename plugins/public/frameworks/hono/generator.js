const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Hono Framework Generator
 *
 * Generates Hono applications for Cloudflare Workers, Bun, Deno, or Node.js.
 * Returns array of { path, content } for idempotent generation.
 */

/**
 * Generate Hono application files
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const { projectName, entities = [] } = context;
  const runtime = config.runtime || 'cloudflare-workers';

  // Core files
  files.push(generateTSConfig(runtime));
  files.push(generateMainEntry(config, projectName, entities, runtime));

  // Runtime-specific files
  if (runtime === 'cloudflare-workers') {
    files.push(generateWranglerConfig(projectName));
  } else if (runtime === 'bun') {
    files.push(generateBunConfig());
  } else if (runtime === 'node') {
    files.push(generateNodeEntry());
  }

  // Middleware
  files.push(generateCorsMiddleware());
  files.push(generateAuthMiddleware());
  files.push(generateLoggerMiddleware());

  // Utils
  files.push(generateResponseHelpers());
  files.push(generateValidation(entities));

  // Database
  files.push(generateDbClient(config, runtime));

  // Generate entity routes
  for (const entity of entities) {
    files.push(generateEntityRoutes(entity, config));
  }

  // Types
  files.push(generateTypes(entities));

  return files;
}

function generateTSConfig(runtime) {
  const types = runtime === 'cloudflare-workers'
    ? ['@cloudflare/workers-types']
    : runtime === 'bun'
      ? ['bun-types']
      : ['@types/node'];

  return {
    path: 'tsconfig.json',
    content: JSON.stringify({
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'bundler',
        lib: ['ES2022'],
        types,
        strict: true,
        esModuleInterop: true,
        skipLibCheck: true,
        forceConsistentCasingInFileNames: true,
        outDir: 'dist',
        rootDir: 'src',
        declaration: true,
        declarationMap: true,
        sourceMap: true,
        baseUrl: '.',
        paths: {
          '@/*': ['src/*']
        }
      },
      include: ['src/**/*'],
      exclude: ['node_modules', 'dist']
    }, null, 2)
  };
}

function generateMainEntry(config, projectName, entities, runtime) {
  const title = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  const entityImports = entities.map(e => {
    const name = e.name.toLowerCase();
    const plural = name.endsWith('s') ? name : name + 's';
    return `import { ${name}Routes } from './routes/${plural}';`;
  }).join('\n');

  const entityRoutes = entities.map(e => {
    const name = e.name.toLowerCase();
    const plural = name.endsWith('s') ? name : name + 's';
    return `app.route('/api/${plural}', ${name}Routes);`;
  }).join('\n');

  const envType = runtime === 'cloudflare-workers'
    ? `
type Bindings = {
  DATABASE_URL: string;
  JWT_SECRET: string;
  // D1 binding if using Cloudflare D1
  DB?: D1Database;
};
`
    : '';

  const appType = runtime === 'cloudflare-workers'
    ? 'Hono<{ Bindings: Bindings }>'
    : 'Hono';

  return {
    path: 'src/index.ts',
    content: readTemplate('extracted', 'generateMainEntry.tpl')
  };
}

function generateWranglerConfig(projectName) {
  const name = projectName.toLowerCase().replace(/[^a-z0-9-]/g, '-');

  return {
    path: 'wrangler.toml',
    content: readTemplate('extracted', 'generateWranglerConfig.tpl')
  };
}

function generateBunConfig() {
  return {
    path: 'bunfig.toml',
    content: `[install]
peer = false
optional = true

[run]
bun = true
`
  };
}

function generateNodeEntry() {
  return {
    path: 'src/server.ts',
    content: readTemplate('extracted', 'generateNodeEntry.tpl')
  };
}

function generateCorsMiddleware() {
  return {
    path: 'src/middleware/cors.ts',
    content: readTemplate('extracted', 'generateCorsMiddleware.tpl')
  };
}

function generateAuthMiddleware() {
  return {
    path: 'src/middleware/auth.ts',
    content: readTemplate('extracted', 'generateAuthMiddleware.tpl')
  };
}

function generateLoggerMiddleware() {
  return {
    path: 'src/middleware/logger.ts',
    content: readTemplate('extracted', 'generateLoggerMiddleware.tpl')
  };
}

function generateResponseHelpers() {
  return {
    path: 'src/utils/response.ts',
    content: readTemplate('extracted', 'generateResponseHelpers.tpl')
  };
}

function generateValidation(entities) {
  const schemas = entities.map(entity => {
    const name = entity.name.toLowerCase();
    const Name = entity.name.charAt(0).toUpperCase() + entity.name.slice(1);
    const fields = entity.fields || [];

    const zodFields = fields.map(f => {
      let zodType = 'z.string()';
      if (f.type === 'number' || f.type === 'Int' || f.type === 'Float') {
        zodType = 'z.number()';
      } else if (f.type === 'boolean' || f.type === 'Boolean') {
        zodType = 'z.boolean()';
      } else if (f.type === 'Date' || f.type === 'DateTime') {
        zodType = 'z.string().datetime()';
      }
      if (f.required === false) {
        zodType += '.optional()';
      }
      return `  ${f.name}: ${zodType},`;
    }).join('\n');

    return `export const ${name}Schema = z.object({
${zodFields}
});

export const create${Name}Schema = ${name}Schema;
export const update${Name}Schema = ${name}Schema.partial();

export type ${Name} = z.infer<typeof ${name}Schema>;
export type Create${Name} = z.infer<typeof create${Name}Schema>;
export type Update${Name} = z.infer<typeof update${Name}Schema>;`;
  }).join('\n\n');

  return {
    path: 'src/utils/validation.ts',
    content: readTemplate('extracted', 'generateValidation.tpl')
  };
}

function generateDbClient(config, runtime) {
  const database = config.database || 'd1';

  if (runtime === 'cloudflare-workers' && database === 'd1') {
    return {
      path: 'src/lib/db.ts',
      content: readTemplate('extracted', 'generateDbClient.tpl')
    };
  }

  // Default: Prisma
  return {
    path: 'src/lib/db.ts',
    content: readTemplate('extracted', 'remove.tpl')
  };
}

function generateEntityRoutes(entity, config) {
  const name = entity.name.toLowerCase();
  const Name = entity.name.charAt(0).toUpperCase() + entity.name.slice(1);
  const plural = name.endsWith('s') ? name : name + 's';
  const fields = entity.fields || [];
  const runtime = config.runtime || 'cloudflare-workers';
  const database = config.database || 'd1';

  const isD1 = runtime === 'cloudflare-workers' && database === 'd1';

  if (isD1) {
    return {
      path: `src/routes/${plural}.ts`,
      content: readTemplate('extracted', 'generateEntityRoutes.tpl')
    };
  }

  // Prisma-based routes
  return {
    path: `src/routes/${plural}.ts`,
    content: readTemplate('extracted', 'generateEntityRoutes-2.tpl')
  };
}

function generateTypes(entities) {
  const entityTypes = entities.map(entity => {
    const Name = entity.name.charAt(0).toUpperCase() + entity.name.slice(1);
    const fields = entity.fields || [];

    const typeFields = fields.map(f => {
      let tsType = 'string';
      if (f.type === 'number' || f.type === 'Int' || f.type === 'Float') {
        tsType = 'number';
      } else if (f.type === 'boolean' || f.type === 'Boolean') {
        tsType = 'boolean';
      } else if (f.type === 'Date' || f.type === 'DateTime') {
        tsType = 'Date';
      }
      const optional = f.required === false ? '?' : '';
      return `  ${f.name}${optional}: ${tsType};`;
    }).join('\n');

    return `export interface ${Name} {
  id: string;
${typeFields}
  createdAt: Date;
  updatedAt: Date;
}`;
  }).join('\n\n');

  return {
    path: 'src/types/index.ts',
    content: readTemplate('extracted', 'generateTypes.tpl')
  };
}

export default { generate };
