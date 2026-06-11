/**
 * Runtime endpoint adapter for auth-jwt.
 * Keeps client-side auth calls framework-agnostic.
 */

const framework: string = '__FRAMEWORK__';

export function getAuthApiBase(): string {
  if (framework === 'next' || framework === 'remix' || framework === 'nuxt') {
    return '/api/auth';
  }
  return '/api/auth';
}

export function authEndpoint(path = ''): string {
  const base = getAuthApiBase();
  if (!path) return base;
  return base + '/' + path.replace(/^\//, '');
}
