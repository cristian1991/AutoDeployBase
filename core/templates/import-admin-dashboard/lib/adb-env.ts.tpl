const PUBLIC_PREFIXES = ['VITE_', 'NEXT_PUBLIC_'];

function readMetaEnv() {
  return (typeof import.meta !== 'undefined' && (import.meta as any)?.env) || {};
}

function readProcessEnv() {
  return (typeof process !== 'undefined' && (process as any)?.env) || {};
}

export function resolveAdbPublicEnv(baseKey: string, fallback = ''): string {
  const metaEnv = readMetaEnv();
  const processEnv = readProcessEnv();

  for (const prefix of PUBLIC_PREFIXES) {
    const key = prefix + baseKey;
    const value = metaEnv[key] ?? processEnv[key];
    if (value !== undefined && value !== null) {
      const normalized = String(value);
      if (normalized.length > 0) {
        return normalized;
      }
    }
  }

  const canonical = metaEnv[baseKey] ?? processEnv[baseKey];
  if (canonical !== undefined && canonical !== null) {
    const normalized = String(canonical);
    if (normalized.length > 0) {
      return normalized;
    }
  }

  return fallback;
}
