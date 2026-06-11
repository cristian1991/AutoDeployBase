/**
 * Nuxt.js Framework Patterns
 *
 * Defines patterns for Nuxt 3 projects:
 * - Plugin registration
 * - API routes in server/api/
 * - Composables
 * - Component auto-imports
 */

export const nuxtPatterns = {
  name: 'nuxt',
  displayName: 'Nuxt.js',
  mitosisTarget: 'vue',

  // File extensions
  extensions: {
    component: '.vue',
    page: '.vue',
    api: '.ts',
    style: '.css',
    composable: '.ts'
  },

  // Directory structure
  directories: {
    pages: 'pages',
    api: 'server/api',
    components: 'components',
    composables: 'composables',
    plugins: 'plugins',
    middleware: 'middleware',
    layouts: 'layouts',
    public: 'public',
    utils: 'utils'
  },

  // Plugin registration pattern
  plugin: {
    // Plugin file template
    template: (name, setup) =>
      `
export default defineNuxtPlugin((nuxtApp) => {
  ${setup}
});
`.trim(),

    // Provider plugin template (for global state/context)
    providerTemplate: (name, providerImport, options = {}) =>
      `
import { ${name} } from '${providerImport}';

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.component('${name}', ${name});
  ${
  options.provide
    ? `
  return {
    provide: {
      ${Object.entries(options.provide)
    .map(([k, v]) => `${k}: ${v}`)
    .join(',\n      ')}
    }
  };`
    : ''
}
});
`.trim(),

    // Plugin file path
    path: name => `plugins/${name}.ts`
  },

  // API route patterns
  apiRoute: {
    // Route file path template
    path: routePath => `server/api${routePath}.ts`,

    // Event handler template
    template: handlers =>
      `
import { defineEventHandler, readBody, getQuery } from 'h3';

export default defineEventHandler(async (event) => {
  const method = event.method;
  
  ${
  handlers.GET
    ? `
  if (method === 'GET') {
    const query = getQuery(event);
    ${handlers.GET}
  }
  `
    : ''
}
  ${
  handlers.POST
    ? `
  if (method === 'POST') {
    const body = await readBody(event);
    ${handlers.POST}
  }
  `
    : ''
}
  ${
  handlers.PUT
    ? `
  if (method === 'PUT') {
    const body = await readBody(event);
    ${handlers.PUT}
  }
  `
    : ''
}
  ${
  handlers.DELETE
    ? `
  if (method === 'DELETE') {
    ${handlers.DELETE}
  }
  `
    : ''
}
  
  throw createError({ statusCode: 405, message: 'Method not allowed' });
});
`.trim(),

    // Dynamic route parameter syntax
    dynamicParam: name => `[${name}]`,

    // Catch-all route syntax
    catchAll: name => `[...${name}]`
  },

  // Composable patterns (Vue 3 Composition API)
  composable: {
    // Composable template
    template: (name, content) =>
      `
export const ${name} = () => {
  ${content}
};
`.trim(),

    // State composable template
    stateTemplate: (name, initialState) =>
      `
import { ref, computed } from 'vue';

export const ${name} = () => {
  const state = ref(${JSON.stringify(initialState)});
  
  const setState = (newState: typeof state.value) => {
    state.value = newState;
  };
  
  return {
    state: computed(() => state.value),
    setState,
  };
};
`.trim(),

    // Async data composable
    asyncDataTemplate: (name, fetcher) =>
      `
export const ${name} = async () => {
  const { data, pending, error, refresh } = await useFetch('${fetcher}');
  
  return {
    data,
    pending,
    error,
    refresh,
  };
};
`.trim(),

    // Path
    path: name => `composables/${name}.ts`
  },

  // Component patterns
  component: {
    // SFC template
    template: (name, script, template, styles = '') =>
      `
<script setup lang="ts">
${script}
</script>

<template>
${template}
</template>

${
  styles
    ? `<style scoped>
${styles}
</style>`
    : ''
}
`.trim(),

    // Component with props
    withProps: (name, props, script, template) =>
      `
<script setup lang="ts">
interface Props {
  ${Object.entries(props)
    .map(([k, v]) => `${k}: ${v};`)
    .join('\n  ')}
}

const props = defineProps<Props>();

${script}
</script>

<template>
${template}
</template>
`.trim(),

    // Path
    path: (name, subdir = '') => `components${subdir ? '/' + subdir : ''}/${name}.vue`
  },

  // Layout patterns
  layout: {
    // Layout template
    template: (name, content) =>
      `
<script setup lang="ts">
${content.script || ''}
</script>

<template>
  <div>
    ${content.before || ''}
    <slot />
    ${content.after || ''}
  </div>
</template>

${
  content.styles
    ? `<style scoped>
${content.styles}
</style>`
    : ''
}
`.trim(),

    // Path
    path: name => `layouts/${name}.vue`
  },

  // Page patterns
  page: {
    // Page template
    template: (route, content) =>
      `
<script setup lang="ts">
${content.script || ''}
</script>

<template>
${content.template}
</template>

${
  content.styles
    ? `<style scoped>
${content.styles}
</style>`
    : ''
}
`.trim(),

    // With meta
    withMeta: (route, meta, content) =>
      `
<script setup lang="ts">
definePageMeta({
  ${Object.entries(meta)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join(',\n  ')}
});

${content.script || ''}
</script>

<template>
${content.template}
</template>
`.trim(),

    // Path
    path: route => `pages${route}.vue`
  },

  // Import helpers
  imports: {
    // Vue imports (auto-imported in Nuxt)
    vue: 'import { ref, computed, watch, onMounted } from \'vue\';',

    // Nuxt composables (auto-imported)
    nuxt: '// Auto-imported: useFetch, useAsyncData, useRoute, useRouter, etc.',

    // Common patterns
    prisma: 'import { prisma } from \'~/server/utils/prisma\';'
  },

  // Config patterns
  config: {
    // nuxt.config.ts additions
    nuxtConfig: additions =>
      `
export default defineNuxtConfig({
  ${Object.entries(additions)
    .map(([k, v]) => `${k}: ${JSON.stringify(v, null, 2)}`)
    .join(',\n  ')}
});
`.trim()
  },

  // File generation helpers
  generate: {
    // Generate a page
    page: (route, content) => ({
      path: `pages${route}.vue`,
      content
    }),

    // Generate a layout
    layout: (name, content) => ({
      path: `layouts/${name}.vue`,
      content
    }),

    // Generate an API route
    api: (route, content) => ({
      path: `server/api${route}.ts`,
      content
    }),

    // Generate a component
    component: (name, content, subdir = '') => ({
      path: `components${subdir ? '/' + subdir : ''}/${name}.vue`,
      content
    }),

    // Generate a composable
    composable: (name, content) => ({
      path: `composables/${name}.ts`,
      content
    }),

    // Generate a plugin
    plugin: (name, content) => ({
      path: `plugins/${name}.ts`,
      content
    }),

    // Generate a server util
    serverUtil: (name, content) => ({
      path: `server/utils/${name}.ts`,
      content
    })
  }
};

export default nuxtPatterns;
