/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_APP_ENV?: 'development' | 'staging' | 'production';
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_API_TIMEOUT_MS?: string;
  readonly VITE_AUTH_TOKEN_STORAGE_KEY?: string;
  readonly VITE_AUTH_REFRESH_TOKEN_STORAGE_KEY?: string;
  readonly VITE_AUTH_TOKEN_HEADER?: string;
  readonly VITE_AUTH_TOKEN_PREFIX?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
