/**
 * SolidStart Framework Patterns
 *
 * Defines patterns for SolidStart projects:
 * - Route structure
 * - API routes
 * - Context/Provider patterns
 * - Reactive primitives
 */

export const solidPatterns = {
  name: 'solid',
  displayName: 'SolidStart',
  mitosisTarget: 'solid',

  // File extensions
  extensions: {
    component: '.tsx',
    page: '.tsx',
    api: '.ts',
    style: '.css'
  },

  // Directory structure
  directories: {
    routes: 'src/routes',
    components: 'src/components',
    lib: 'src/lib',
    context: 'src/context',
    public: 'public'
  },

  // Route patterns
  route: {
    // Page route template
    template: content =>
      `
import { createSignal, createEffect } from 'solid-js';
import { useParams, useSearchParams } from '@solidjs/router';
${content.imports || ''}

export default function ${content.name || 'Page'}() {
  ${content.params ? 'const params = useParams();' : ''}
  ${content.searchParams ? 'const [searchParams, setSearchParams] = useSearchParams();' : ''}
  
  ${content.body}
}
`.trim(),

    // Route with data loading
    withRouteData: content =>
      `
import { createRouteData, useRouteData } from 'solid-start';
${content.imports || ''}

export function routeData() {
  return createRouteData(async () => {
    ${content.loader}
  });
}

export default function ${content.name || 'Page'}() {
  const data = useRouteData<typeof routeData>();
  
  ${content.body}
}
`.trim(),

    // Path
    path: route => `src/routes${route}.tsx`,

    // Dynamic route parameter syntax
    dynamicParam: name => `[${name}]`,

    // Catch-all route syntax
    catchAll: name => `[...${name}]`
  },

  // API route patterns
  apiRoute: {
    // API route template
    template: handlers =>
      `
import { APIEvent, json } from 'solid-start/api';

${
  handlers.GET
    ? `
export async function GET({ request, params }: APIEvent) {
  ${handlers.GET}
}
`
    : ''
}
${
  handlers.POST
    ? `
export async function POST({ request, params }: APIEvent) {
  const body = await request.json();
  ${handlers.POST}
}
`
    : ''
}
${
  handlers.PUT
    ? `
export async function PUT({ request, params }: APIEvent) {
  const body = await request.json();
  ${handlers.PUT}
}
`
    : ''
}
${
  handlers.DELETE
    ? `
export async function DELETE({ request, params }: APIEvent) {
  ${handlers.DELETE}
}
`
    : ''
}
`.trim(),

    // Path
    path: routePath => `src/routes/api${routePath}.ts`,

    // Dynamic route parameter syntax
    dynamicParam: name => `[${name}]`
  },

  // Context/Provider patterns
  context: {
    // Context template
    template: (name, content) =>
      `
import { createContext, useContext, ParentComponent } from 'solid-js';
import { createStore } from 'solid-js/store';

interface ${name}State {
  ${content.stateType || 'value: any;'}
}

interface ${name}Actions {
  ${content.actionsType || ''}
}

type ${name}ContextValue = [${name}State, ${name}Actions];

const ${name}Context = createContext<${name}ContextValue>();

export const ${name}Provider: ParentComponent = (props) => {
  const [state, setState] = createStore<${name}State>(${content.initialState || '{}'});
  
  const actions: ${name}Actions = {
    ${content.actions || ''}
  };
  
  return (
    <${name}Context.Provider value={[state, actions]}>
      {props.children}
    </${name}Context.Provider>
  );
};

export function use${name}() {
  const context = useContext(${name}Context);
  if (!context) {
    throw new Error('use${name} must be used within a ${name}Provider');
  }
  return context;
}
`.trim(),

    // Path
    path: name => `src/context/${name}.tsx`
  },

  // Component patterns
  component: {
    // Component template
    template: (name, content) =>
      `
import { Component } from 'solid-js';
${content.imports || ''}

interface ${name}Props {
  ${
  content.props
    ? Object.entries(content.props)
      .map(([k, v]) => `${k}: ${v};`)
      .join('\n  ')
    : ''
}
}

const ${name}: Component<${name}Props> = (props) => {
  ${content.body}
};

export default ${name};
`.trim(),

    // Component with signals
    withSignals: (name, signals, content) =>
      `
import { Component, createSignal, createEffect } from 'solid-js';
${content.imports || ''}

interface ${name}Props {
  ${
  content.props
    ? Object.entries(content.props)
      .map(([k, v]) => `${k}: ${v};`)
      .join('\n  ')
    : ''
}
}

const ${name}: Component<${name}Props> = (props) => {
  ${signals.map(s => `const [${s.name}, set${s.name.charAt(0).toUpperCase() + s.name.slice(1)}] = createSignal(${JSON.stringify(s.initial)});`).join('\n  ')}
  
  ${content.body}
};

export default ${name};
`.trim(),

    // Path
    path: (name, subdir = '') => `src/components${subdir ? '/' + subdir : ''}/${name}.tsx`
  },

  // Reactive primitives
  primitives: {
    // Signal
    signal: (name, initial) =>
      `const [${name}, set${name.charAt(0).toUpperCase() + name.slice(1)}] = createSignal(${JSON.stringify(initial)});`,

    // Store
    store: (name, initial) =>
      `const [${name}, set${name.charAt(0).toUpperCase() + name.slice(1)}] = createStore(${JSON.stringify(initial)});`,

    // Effect
    effect: (deps, body) => `createEffect(() => { ${body} });`,

    // Memo
    memo: (name, compute) => `const ${name} = createMemo(() => ${compute});`,

    // Resource (for async data)
    resource: (name, fetcher, source = null) =>
      source
        ? `const [${name}] = createResource(() => ${source}, ${fetcher});`
        : `const [${name}] = createResource(${fetcher});`
  },

  // Root layout patterns
  root: {
    // Root template
    template: content =>
      `
import { Suspense } from 'solid-js';
import { Body, ErrorBoundary, FileRoutes, Head, Html, Meta, Routes, Scripts, Title } from 'solid-start';
${content.imports || ''}

export default function Root() {
  return (
    <Html lang="en">
      <Head>
        <Title>${content.title || 'App'}</Title>
        <Meta charset="utf-8" />
        <Meta name="viewport" content="width=device-width, initial-scale=1" />
        ${content.meta || ''}
      </Head>
      <Body>
        ${content.providers?.map(p => `<${p}>`).join('\n        ') || ''}
          <Suspense>
            <ErrorBoundary>
              <Routes>
                <FileRoutes />
              </Routes>
            </ErrorBoundary>
          </Suspense>
        ${
  content.providers
    ?.map(p => `</${p}>`)
    .reverse()
    .join('\n        ') || ''
}
        <Scripts />
      </Body>
    </Html>
  );
}
`.trim()
  },

  // Import helpers
  imports: {
    // Solid imports
    solid: 'import { createSignal, createEffect, createMemo, onMount, onCleanup } from \'solid-js\';',
    solidStore: 'import { createStore, produce } from \'solid-js/store\';',

    // SolidStart imports
    solidStart: 'import { useParams, useSearchParams, useNavigate } from \'@solidjs/router\';',
    solidStartApi: 'import { json, redirect } from \'solid-start/api\';',

    // Common patterns
    prisma: 'import { prisma } from \'~/lib/prisma\';'
  },

  // File generation helpers
  generate: {
    // Generate a page
    page: (route, content) => ({
      path: `src/routes${route}.tsx`,
      content
    }),

    // Generate an API route
    api: (route, content) => ({
      path: `src/routes/api${route}.ts`,
      content
    }),

    // Generate a component
    component: (name, content, subdir = '') => ({
      path: `src/components${subdir ? '/' + subdir : ''}/${name}.tsx`,
      content
    }),

    // Generate a context
    context: (name, content) => ({
      path: `src/context/${name}.tsx`,
      content
    }),

    // Generate a lib file
    lib: (name, content) => ({
      path: `src/lib/${name}.ts`,
      content
    })
  }
};

export default solidPatterns;
