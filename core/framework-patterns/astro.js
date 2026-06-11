/**
 * Astro Framework Patterns
 *
 * Defines lightweight patterns for Astro projects:
 * - API endpoints in src/pages/api/
 * - React islands for component surfaces
 * - Astro route/layout structure
 */

export const astroPatterns = {
  name: 'astro',
  displayName: 'Astro',
  mitosisTarget: 'react',

  extensions: {
    component: '.tsx',
    page: '.astro',
    api: '.ts',
    style: '.css'
  },

  directories: {
    pages: 'src/pages',
    api: 'src/pages/api',
    components: 'src/components',
    lib: 'src/lib',
    layouts: 'src/layouts',
    styles: 'src/styles',
    public: 'public'
  },

  apiRoute: {
    path: (routePath) => {
      const normalized = String(routePath || '/').replace(/^\//, '');
      return `src/pages/api/${normalized}.ts`;
    },
    dynamicParam: (name) => `[${name}]`,
    catchAll: (name) => `[...${name}]`
  }
};
