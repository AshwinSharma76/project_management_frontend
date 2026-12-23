type AppEnv = 'development' | 'staging' | 'production';

function resolveEnv(value: string | undefined): AppEnv {
  if (value === 'staging' || value === 'production') {
    return value;
  }
  return 'development';
}

function resolvePositiveNumber(
  value: string | undefined,
  fallback: number,
): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const appEnv = resolveEnv(import.meta.env.VITE_APP_ENV);
const rawBaseUrl =
  import.meta.env.VITE_API_BASE_URL ??
  'https://project-management-uat.vercel.app/api/v1';

export const env = {
  appName: import.meta.env.VITE_APP_NAME ?? 'ProjectFlow',
  appEnv,
  apiBaseUrl: rawBaseUrl.replace(/\/+$/, ''),
  apiTimeoutMs: Math.max(
    resolvePositiveNumber(import.meta.env.VITE_API_TIMEOUT_MS, 30000),
    30000,
  ),
  auth: {
    tokenStorageKey:
      import.meta.env.VITE_AUTH_TOKEN_STORAGE_KEY ?? 'accessToken',
    refreshTokenStorageKey:
      import.meta.env.VITE_AUTH_REFRESH_TOKEN_STORAGE_KEY ?? 'refreshToken',
    tokenHeader: import.meta.env.VITE_AUTH_TOKEN_HEADER ?? 'Authorization',
    tokenPrefix: import.meta.env.VITE_AUTH_TOKEN_PREFIX ?? 'Bearer',
  },
  isDevelopment: appEnv === 'development',
  isProduction: appEnv === 'production',
} as const;
