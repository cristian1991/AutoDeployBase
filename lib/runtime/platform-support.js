const WINDOWS_OVERRIDE_ENV = 'ADB_ENABLE_DEPRECATED_WINDOWS';

export function isDeprecatedWindowsOverrideEnabled() {
  return process.env[WINDOWS_OVERRIDE_ENV] === '1';
}

export function assertSupportedPlatform(context = 'AutoDeployBase') {
  if (process.platform !== 'win32') {
    return;
  }

  if (isDeprecatedWindowsOverrideEnabled()) {
    return;
  }

  throw new Error(
    `${context}: Windows support is deprecated and disabled by default. ` +
      `Run on Linux, or set ${WINDOWS_OVERRIDE_ENV}=1 for best-effort legacy behavior.`
  );
}

export const PLATFORM_SUPPORT = {
  windowsOverrideEnv: WINDOWS_OVERRIDE_ENV
};
