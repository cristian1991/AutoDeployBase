/**
 * SvelteKit Framework Patterns
 *
 * Defines patterns for SvelteKit projects:
 * - Layout structure (+layout.svelte)
 * - API routes (+server.ts)
 * - Stores for state management
 * - Component patterns
 */

export const sveltePatterns = {
  name: 'svelte',
  displayName: 'SvelteKit',
  mitosisTarget: 'svelte',

  // File extensions
  extensions: {
    component: '.svelte',
    page: '.svelte',
    api: '.ts',
    style: '.css',
    store: '.ts'
  },

  // Directory structure
  directories: {
    routes: 'src/routes',
    lib: 'src/lib',
    components: 'src/lib/components',
    stores: 'src/lib/stores',
    server: 'src/lib/server',
    static: 'static'
  },

  // Layout patterns
  layout: {
    // Layout template
    template: content =>
      `
<script lang="ts">
  ${content.script || ''}
</script>

${content.before || ''}
<slot />
${content.after || ''}

${
  content.styles
    ? `<style>
${content.styles}
</style>`
    : ''
}
`.trim(),

    // Layout with data loading
    withLoad: (loadFn, content) =>
      `
<script lang="ts">
  import type { LayoutData } from './$types';
  
  export let data: LayoutData;
  
  ${content.script || ''}
</script>

${content.template}
`.trim(),

    // Path
    path: (route = '') => `src/routes${route}/+layout.svelte`,

    // Server layout path
    serverPath: (route = '') => `src/routes${route}/+layout.server.ts`
  },

  // Page patterns
  page: {
    // Page template
    template: content =>
      `
<script lang="ts">
  ${content.script || ''}
</script>

${content.template}

${
  content.styles
    ? `<style>
${content.styles}
</style>`
    : ''
}
`.trim(),

    // Page with data loading
    withLoad: content =>
      `
<script lang="ts">
  import type { PageData } from './$types';
  
  export let data: PageData;
  
  ${content.script || ''}
</script>

${content.template}

${
  content.styles
    ? `<style>
${content.styles}
</style>`
    : ''
}
`.trim(),

    // Path
    path: route => `src/routes${route}/+page.svelte`,

    // Server page path
    serverPath: route => `src/routes${route}/+page.server.ts`
  },

  // API route patterns
  apiRoute: {
    // Route file path template
    path: routePath => `src/routes/api${routePath}/+server.ts`,

    // Request handler template
    template: handlers =>
      `
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

${
  handlers.GET
    ? `
export const GET: RequestHandler = async ({ url, locals }) => {
  ${handlers.GET}
};
`
    : ''
}
${
  handlers.POST
    ? `
export const POST: RequestHandler = async ({ request, locals }) => {
  const body = await request.json();
  ${handlers.POST}
};
`
    : ''
}
${
  handlers.PUT
    ? `
export const PUT: RequestHandler = async ({ request, locals }) => {
  const body = await request.json();
  ${handlers.PUT}
};
`
    : ''
}
${
  handlers.DELETE
    ? `
export const DELETE: RequestHandler = async ({ params, locals }) => {
  ${handlers.DELETE}
};
`
    : ''
}
`.trim(),

    // Dynamic route parameter syntax
    dynamicParam: name => `[${name}]`,

    // Catch-all route syntax
    catchAll: name => `[...${name}]`
  },

  // Store patterns (Svelte stores for state management)
  store: {
    // Writable store template
    writable: (name, initialValue) =>
      `
import { writable } from 'svelte/store';

export const ${name} = writable(${JSON.stringify(initialValue)});
`.trim(),

    // Readable store template
    readable: (name, initialValue, startFn) =>
      `
import { readable } from 'svelte/store';

export const ${name} = readable(${JSON.stringify(initialValue)}, (set) => {
  ${startFn}
  
  return () => {
    // Cleanup
  };
});
`.trim(),

    // Derived store template
    derived: (name, stores, deriveFn) =>
      `
import { derived } from 'svelte/store';
import { ${stores.join(', ')} } from './';

export const ${name} = derived(
  [${stores.join(', ')}],
  ([$${stores.join(', $')}]) => {
    ${deriveFn}
  }
);
`.trim(),

    // Custom store template
    custom: (name, content) =>
      `
import { writable } from 'svelte/store';

function create${name.charAt(0).toUpperCase() + name.slice(1)}() {
  const { subscribe, set, update } = writable(${content.initial || 'null'});
  
  return {
    subscribe,
    ${content.methods || ''}
  };
}

export const ${name} = create${name.charAt(0).toUpperCase() + name.slice(1)}();
`.trim(),

    // Path
    path: name => `src/lib/stores/${name}.ts`
  },

  // Component patterns
  component: {
    // Component template
    template: content =>
      `
<script lang="ts">
  ${content.script || ''}
</script>

${content.template}

${
  content.styles
    ? `<style>
${content.styles}
</style>`
    : ''
}
`.trim(),

    // Component with props
    withProps: (props, content) =>
      `
<script lang="ts">
  ${Object.entries(props)
    .map(([name, type]) => `export let ${name}: ${type};`)
    .join('\n  ')}
  
  ${content.script || ''}
</script>

${content.template}

${
  content.styles
    ? `<style>
${content.styles}
</style>`
    : ''
}
`.trim(),

    // Path
    path: (name, subdir = '') => `src/lib/components${subdir ? '/' + subdir : ''}/${name}.svelte`
  },

  // Load function patterns
  load: {
    // Page load function
    pageLoad: content =>
      `
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, fetch, parent }) => {
  ${content}
};
`.trim(),

    // Server load function
    serverLoad: content =>
      `
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
  ${content}
};
`.trim(),

    // Layout load function
    layoutLoad: content =>
      `
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ fetch, parent }) => {
  ${content}
};
`.trim()
  },

  // Import helpers
  imports: {
    // Svelte imports
    svelte: 'import { onMount, onDestroy, createEventDispatcher } from \'svelte\';',

    // Store imports
    stores: 'import { writable, readable, derived } from \'svelte/store\';',

    // SvelteKit imports
    kit: 'import { goto, invalidate } from \'$app/navigation\';',
    kitStores: 'import { page } from \'$app/stores\';',

    // Common patterns
    prisma: 'import { prisma } from \'$lib/server/prisma\';'
  },

  // Config patterns
  config: {
    // svelte.config.js additions
    svelteConfig: additions =>
      `
import adapter from '@sveltejs/adapter-auto';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter(),
    ${Object.entries(additions)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join(',\n    ')}
  }
};

export default config;
`.trim()
  },

  // File generation helpers
  generate: {
    // Generate a page
    page: (route, content) => ({
      path: `src/routes${route}/+page.svelte`,
      content
    }),

    // Generate a layout
    layout: (route, content) => ({
      path: `src/routes${route}/+layout.svelte`,
      content
    }),

    // Generate an API route
    api: (route, content) => ({
      path: `src/routes/api${route}/+server.ts`,
      content
    }),

    // Generate a component
    component: (name, content, subdir = '') => ({
      path: `src/lib/components${subdir ? '/' + subdir : ''}/${name}.svelte`,
      content
    }),

    // Generate a store
    store: (name, content) => ({
      path: `src/lib/stores/${name}.ts`,
      content
    }),

    // Generate a server lib file
    serverLib: (name, content) => ({
      path: `src/lib/server/${name}.ts`,
      content
    })
  }
};

export default sveltePatterns;
