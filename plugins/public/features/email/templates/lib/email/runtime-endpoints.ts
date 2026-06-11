/**
 * Runtime endpoint adapter for feature-email.
 * Keeps client/UI code framework-agnostic.
 */

const framework: string = '__FRAMEWORK__';

export function getEmailApiBase(): string {
  if (framework === 'next' || framework === 'remix' || framework === 'nuxt') {
    return '/api/email';
  }
  return '/api/email';
}

export function emailEndpoint(path = ''): string {
  const base = getEmailApiBase();
  if (!path) return base;
  return base + '/' + path.replace(/^\//, '');
}
