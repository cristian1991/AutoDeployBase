/**
 * Runtime endpoint adapter for feature-file-storage.
 * Keeps client/provider-facing URL paths framework-agnostic.
 */

const framework: string = '__FRAMEWORK__';

export function getUploadApiBase(): string {
  if (framework === 'next' || framework === 'remix' || framework === 'nuxt') {
    return '/api/upload';
  }
  return '/api/upload';
}

export function uploadEndpoint(path = ''): string {
  const base = getUploadApiBase();
  if (!path) return base;
  return base + '/' + path.replace(/^\//, '');
}

export function uploadKeyEndpoint(key: string): string {
  return uploadEndpoint(encodeURIComponent(key));
}

export function uploadsPublicBase(): string {
  return '/api/uploads';
}
