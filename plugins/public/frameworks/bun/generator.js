/**
 * Bun Fullstack Framework Generator
 *
 * Generates a Bun-native fullstack app where the adb-render-mode contract is
 * honored by the runtime itself: streaming SSR via renderToReadableStream,
 * hydrated islands only for `csr` components, zero framework dependency for
 * server rendering. Spec: docs/RUNTIME_BUN_SSR_ADAPTER.md
 *
 * Returns array of { path, content } for idempotent generation.
 */

export async function generate(config, context = {}) {
  const { projectName = 'bun-app' } = context;
  const port = config?.port || 3000;

  return [
    { path: '.bun-version', content: '1.3\n' },
    { path: 'tsconfig.json', content: tsconfig() },
    { path: 'lib/render-mode.tsx', content: renderModeLib() },
    { path: 'components/App.tsx', content: appComponent(projectName) },
    { path: 'components/LiveClock.tsx', content: liveClock() },
    { path: 'client/hydrate.tsx', content: hydrateEntry() },
    { path: 'server.tsx', content: server(projectName, port) },
  ];
}

function tsconfig() {
  return JSON.stringify({
    compilerOptions: {
      target: 'ESNext',
      module: 'ESNext',
      moduleResolution: 'bundler',
      jsx: 'react-jsx',
      strict: true,
      skipLibCheck: true,
      noEmit: true,
      types: ['bun-types'],
    },
    include: ['**/*.ts', '**/*.tsx'],
  }, null, 2) + '\n';
}

function renderModeLib() {
  return `/**
 * adb-render-mode contract resolver (schema 1.0) for the Bun runtime lane.
 *
 * "use server" (ADB classifier) -> ssr : server-rendered, never hydrated, zero client JS
 * "use client"                  -> csr : server-rendered placeholder, hydrated as an island
 * default                       -> auto: server-rendered; hydrates only inside csr subtrees
 */
import type { ComponentType, ReactNode } from 'react';

export type RenderMode = 'auto' | 'ssr' | 'csr';

type ModedComponent = ComponentType<any> & { renderMode?: RenderMode; islandName?: string };

export function getRenderMode(component: ModedComponent): RenderMode {
  return component.renderMode ?? 'auto';
}

export function markSSR<T extends ModedComponent>(component: T): T {
  component.renderMode = 'ssr';
  return component;
}

export function markCSR<T extends ModedComponent>(component: T, islandName: string): T {
  component.renderMode = 'csr';
  component.islandName = islandName;
  return component;
}

/**
 * Island wrapper: on the server this renders the component's SSR output inside
 * a marked node carrying its serialized props; the client bundle hydrates
 * exactly these nodes and nothing else.
 */
export function Island({ component: Component, props = {} }: { component: ModedComponent; props?: Record<string, unknown> }): ReactNode {
  const name = Component.islandName;
  if (!name) {
    throw new Error('Island requires a component registered with markCSR(component, islandName)');
  }
  return (
    <div data-adb-island={name} data-adb-props={JSON.stringify(props)}>
      <Component {...props} />
    </div>
  );
}
`;
}

function appComponent(projectName) {
  return `/** "use server" — adb-render-mode: ssr. Rendered by the Bun runtime; ships no client JS. */
import { markSSR, Island } from '../lib/render-mode';
import { LiveClock } from './LiveClock';

function AppComponent() {
  return (
    <main style={{ fontFamily: 'system-ui', maxWidth: 720, margin: '4rem auto', padding: '0 1rem' }}>
      <h1>${projectName}</h1>
      <p>
        This page was streamed by <code>Bun.serve</code> + <code>renderToReadableStream</code>.
        No framework rendered it — the runtime did.
      </p>
      <p>The clock below is a <code>csr</code> island; it is the only thing hydrated on this page:</p>
      <Island component={LiveClock} props={{ label: 'hydrated island' }} />
    </main>
  );
}

export const App = markSSR(AppComponent);
`;
}

function liveClock() {
  return `/** "use client" — adb-render-mode: csr. Server renders the initial markup; the client hydrates it. */
import { useEffect, useState } from 'react';
import { markCSR } from '../lib/render-mode';

function LiveClockComponent({ label = 'clock' }: { label?: string }) {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date().toLocaleTimeString());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <p><strong>{label}:</strong> {now ?? 'server-rendered, waiting for hydration'}</p>;
}

export const LiveClock = markCSR(LiveClockComponent, 'LiveClock');
`;
}

function hydrateEntry() {
  return `/** Hydrates exactly the csr islands the server marked — nothing else. */
import { hydrateRoot } from 'react-dom/client';
import { LiveClock } from '../components/LiveClock';

const registry: Record<string, React.ComponentType<any>> = {
  LiveClock,
};

for (const node of document.querySelectorAll<HTMLElement>('[data-adb-island]')) {
  const name = node.dataset.adbIsland!;
  const Component = registry[name];
  if (!Component) continue;
  const props = JSON.parse(node.dataset.adbProps || '{}');
  hydrateRoot(node, <Component {...props} />);
}
`;
}

function server(projectName, port) {
  return `/**
 * ${projectName} — Bun-native fullstack server.
 * Streaming SSR by the runtime (adb-render-mode: ssr default), csr islands
 * hydrated from a Bun.build client bundle. No framework in the render path.
 */
import { renderToReadableStream } from 'react-dom/server';
import { App } from './components/App';

// Bundle the island hydrator once at boot (Bun is the bundler too).
const clientBuild = await Bun.build({
  entrypoints: ['./client/hydrate.tsx'],
  target: 'browser',
  minify: process.env.NODE_ENV === 'production',
});
const hydrateJs = await clientBuild.outputs[0].text();

function Document() {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${projectName}</title>
      </head>
      <body>
        <App />
      </body>
    </html>
  );
}

const server = Bun.serve({
  port: ${port},
  routes: {
    '/api/health': () => Response.json({ ok: true, runtime: 'bun', ssr: 'runtime' }),
    '/_adb/hydrate.js': () => new Response(hydrateJs, { headers: { 'content-type': 'text/javascript' } }),
  },
  async fetch() {
    const stream = await renderToReadableStream(<Document />, {
      bootstrapModules: ['/_adb/hydrate.js'],
    });
    return new Response(stream, { headers: { 'content-type': 'text/html' } });
  },
});

console.log(\`\${'${projectName}'} running on http://localhost:\${server.port} (SSR by the runtime)\`);
`;
}
