import { env } from '@/config/env';
import type { AuthTokens } from '@/types/api';

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(env.auth.tokenStorageKey);
  } catch {
    return null;
  }
}

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(env.auth.refreshTokenStorageKey);
  } catch {
    return null;
  }
}

export function saveTokens(tokens: Pick<AuthTokens, 'accessToken' | 'refreshToken'>): void {
  try {
    localStorage.setItem(env.auth.tokenStorageKey, tokens.accessToken);
    localStorage.setItem(env.auth.refreshTokenStorageKey, tokens.refreshToken);
  } catch {
    // ignore storage quota errors
  }
}

export function clearTokens(): void {
  try {
    localStorage.removeItem(env.auth.tokenStorageKey);
    localStorage.removeItem(env.auth.refreshTokenStorageKey);
  } catch {
    // ignore
  }
}

export function hasStoredSession(): boolean {
  return Boolean(getAccessToken() || getRefreshToken());
}
