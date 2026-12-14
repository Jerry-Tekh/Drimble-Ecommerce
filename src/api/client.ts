import type { ApiErrorResponse } from './contracts.ts';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1';
let csrfTokenValue: string | null = null;
let accessTokenValue: string | null = null;
const csrfExemptMutationPaths = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/verification/resend',
  '/auth/verify-email',
  '/auth/password/forgot',
  '/auth/password/reset',
  '/newsletter/subscribe',
  '/newsletter/confirm',
  '/newsletter/unsubscribe',
]);

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

function rememberAuthTokens(payload: unknown) {
  if (typeof payload !== 'object' || payload === null) return;
  if ('csrfToken' in payload && typeof payload.csrfToken === 'string') {
    csrfTokenValue = payload.csrfToken;
  }
  if ('accessToken' in payload && typeof payload.accessToken === 'string') {
    accessTokenValue = payload.accessToken;
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }

  const result: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const apiError = result as ApiErrorResponse | undefined;
    throw new ApiClientError(
      response.status,
      apiError?.error?.code ?? 'REQUEST_FAILED',
      apiError?.error?.message ?? 'The request could not be completed.',
      apiError?.error?.requestId,
    );
  }
  return result as T;
}

function requestHeaders(includeAccessToken = true) {
  const headers = new Headers({ accept: 'application/json' });
  if (includeAccessToken && accessTokenValue) {
    headers.set('authorization', `Bearer ${accessTokenValue}`);
  }
  if (csrfTokenValue) {
    headers.set('x-csrf-token', csrfTokenValue);
  }
  return headers;
}

async function refreshAuthTokens() {
  csrfTokenValue = null;
  accessTokenValue = null;
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: { accept: 'application/json' },
    credentials: 'include',
  });
  const payload = await parseResponse<unknown>(response);
  rememberAuthTokens(payload);
}

async function ensureCsrfToken(path: string, method: string) {
  const guestMutationAllowed = path === '/pricing/quote' ||
    path === '/cart/items' || path.startsWith('/cart/items/');
  if (
    ['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) ||
    csrfExemptMutationPaths.has(path) ||
    csrfTokenValue
  ) {
    return;
  }

  try {
    await refreshAuthTokens();
  } catch (error) {
    if (guestMutationAllowed && error instanceof ApiClientError && error.status === 401) return;
    throw error;
  }
  if (!csrfTokenValue || !accessTokenValue) {
    if (guestMutationAllowed) return;
    throw new ApiClientError(
      403,
      'CSRF_TOKEN_UNAVAILABLE',
      'The request could not be verified. Please sign in again.',
    );
  }
}

async function requestWithCsrfRecovery<T>(
  path: string,
  init: RequestInit,
): Promise<T> {
  const send = (requestInit: RequestInit) =>
    fetch(`${API_BASE_URL}${path}`, requestInit);
  const sendAndParse = async (requestInit: RequestInit) => {
    try {
      return await parseResponse<T>(await send(requestInit));
    } catch (error) {
      const isSafeRead = (requestInit.method ?? 'GET').toUpperCase() === 'GET';
      if (
        !isSafeRead ||
        !(error instanceof ApiClientError) ||
        error.status < 500
      ) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
      return parseResponse<T>(await send(requestInit));
    }
  };

  try {
    return await sendAndParse(init);
  } catch (error) {
    if (
      !(error instanceof ApiClientError) ||
      !['CSRF_VALIDATION_FAILED', 'AUTHENTICATION_REQUIRED'].includes(
        error.code,
      ) ||
      path === '/auth/me'
    ) {
      throw error;
    }

    try {
      await refreshAuthTokens();
    } catch {
      accessTokenValue = null;
      csrfTokenValue = null;
      throw error;
    }
    if (!csrfTokenValue || !accessTokenValue) {
      throw error;
    }

    const retryHeaders = new Headers(init.headers);
    retryHeaders.set('authorization', `Bearer ${accessTokenValue}`);
    retryHeaders.set('x-csrf-token', csrfTokenValue);
    return sendAndParse({ ...init, headers: retryHeaders });
  }
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; headers?: HeadersInit } = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  await ensureCsrfToken(path, method);
  const headers = requestHeaders(path !== '/auth/me');
  new Headers(options.headers).forEach((value, name) => {
    headers.set(name, value);
  });
  if (options.body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  const result = await requestWithCsrfRecovery<T>(path, {
    method,
    headers,
    credentials: 'include',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (path === '/auth/login' || path === '/auth/me') {
    rememberAuthTokens(result);
  } else if (path === '/auth/verify-email') {
    rememberAuthTokens(result);
  } else if (path === '/auth/logout') {
    csrfTokenValue = null;
    accessTokenValue = null;
  }
  return result;
}

export async function apiUpload<T>(path: string, body: FormData): Promise<T> {
  await ensureCsrfToken(path, 'POST');
  const result = await requestWithCsrfRecovery<T>(path, {
    method: 'POST',
    headers: requestHeaders(),
    credentials: 'include',
    body,
  });
  return result;
}
