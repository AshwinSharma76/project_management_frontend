import { env } from '@/config/env';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from '@/services/storage';
import type { ApiEnvelope, AuthTokens } from '@/types/api';

const NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
];

export class ApiError extends Error {
  public readonly status: number;
  public readonly errors: Record<string, string> | null;
  public readonly requestId: string | null;
  public readonly timestamp: string | null;

  constructor(params: {
    message: string;
    status: number;
    errors?: Record<string, string> | null;
    requestId?: string | null;
    timestamp?: string | null;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.errors = params.errors ?? null;
    this.requestId = params.requestId ?? null;
    this.timestamp = params.timestamp ?? null;
  }
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onSessionExpired(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifySessionExpired(): void {
  unauthorizedListeners.forEach((listener) => listener());
}

// Shared promise so parallel 401 responses trigger ONLY ONE refresh call.
// Using the same refreshToken twice counts as token theft on the server.
let refreshingPromise: Promise<void> | null = null;

function isNoRefreshPath(path: string): boolean {
  const cleanPath = path.split('?')[0];
  return NO_REFRESH_PATHS.includes(cleanPath);
}

async function rawSend(
  path: string,
  method: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  const token = getAccessToken();
  const headers: Record<string, string> = {};

  // For a file upload the browser sets the Content-Type itself.
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) {
    headers['Content-Type'] = 'application/json';
  }

  if (token && !isNoRefreshPath(path)) {
    headers[env.auth.tokenHeader] = `${env.auth.tokenPrefix} ${token}`;
  }

  const timeoutSignal = AbortSignal.timeout(env.apiTimeoutMs);
  const combinedSignal = signal
    ? typeof AbortSignal.any === 'function'
      ? AbortSignal.any([signal, timeoutSignal])
      : signal
    : timeoutSignal;

  // Important: Do NOT send cookies (no credentials: 'include').
  return fetch(`${env.apiBaseUrl}${path}`, {
    method,
    headers,
    body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
    signal: combinedSignal,
  });
}

async function parseResponse<T>(res: Response): Promise<ApiEnvelope<T>> {
  let json: ApiEnvelope<T>;
  try {
    json = (await res.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiError({
      message: res.ok
        ? 'Unexpected empty response from server.'
        : `Request failed with status ${res.status}.`,
      status: res.status,
    });
  }

  if (res.ok && json.success) {
    return json;
  }

  throw new ApiError({
    message: json.message || `Request failed with status ${res.status}.`,
    status: res.status,
    errors: json.errors ?? null,
    requestId: json.requestId ?? null,
    timestamp: json.timestamp ?? null,
  });
}

async function performRefresh(): Promise<void> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new ApiError({ message: 'Please log in', status: 401 });
  }

  const res = await rawSend('/auth/refresh', 'POST', { refreshToken });
  const { data } = await parseResponse<AuthTokens>(res);
  saveTokens(data);
}

export async function refreshSessionOnce(): Promise<void> {
  refreshingPromise ??= performRefresh().finally(() => {
    refreshingPromise = null;
  });

  try {
    await refreshingPromise;
  } catch (err) {
    // 429 and 503 only mean "try later", so the tokens stay
    if (err instanceof ApiError && [400, 401, 403].includes(err.status)) {
      clearTokens();
      notifySessionExpired();
    }
    throw err;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  return (await apiRequestWithMessage<T>(path, options)).data;
}

/** Like apiRequest, for calls whose success message is shown to the user. */
export async function apiRequestWithMessage<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; message: string }> {
  return parseResponse<T>(await sendWithRefresh(path, options));
}

/** For calls that answer with a file. Their errors are still JSON. */
export async function apiDownload(path: string): Promise<Blob> {
  const res = await sendWithRefresh(path);
  if (res.ok) return res.blob();
  await parseResponse(res);
  throw new ApiError({ message: 'Download failed.', status: res.status });
}

async function sendWithRefresh(
  path: string,
  options: RequestOptions = {},
): Promise<Response> {
  const { method = 'GET', body, signal } = options;

  let res: Response;
  try {
    res = await rawSend(path, method, body, signal);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new ApiError({
        message:
          'The server took too long to respond. It may be waking up — please try again.',
        status: 503,
      });
    }
    throw new ApiError({
      message: 'Network error. Please check your internet connection.',
      status: 0,
    });
  }

  // On 401 (except auth endpoints), refresh ONCE and repeat. Never refresh on 403.
  if (res.status === 401 && !isNoRefreshPath(path) && getRefreshToken()) {
    await refreshSessionOnce();
    res = await rawSend(path, method, body, signal);
  }

  return res;
}

export function getErrorMessage(
  error: unknown,
  fallback = 'Something went wrong',
): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}
