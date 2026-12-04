import type { ApiErrorResponse } from './contracts.ts';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1';
let csrfTokenValue: string | null = null;

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

function rememberCsrfToken(payload: unknown) {
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('csrfToken' in payload)
  ) {
    return;
  }
  const token = payload.csrfToken;
  if (typeof token === 'string' && token.length > 0) {
    csrfTokenValue = token;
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
    );
  }
  return result as T;
}

function requestHeaders(method: string) {
  const headers = new Headers({ accept: 'application/json' });
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    if (csrfTokenValue) {
      headers.set('x-csrf-token', csrfTokenValue);
    }
  }
  return headers;
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; headers?: HeadersInit } = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers = requestHeaders(method);
  new Headers(options.headers).forEach((value, name) => {
    headers.set(name, value);
  });
  if (options.body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const result = await parseResponse<T>(response);
  if (path === '/auth/login' || path === '/auth/me') {
    rememberCsrfToken(result);
  } else if (path === '/auth/logout') {
    csrfTokenValue = null;
  }
  return result;
}

export async function apiUpload<T>(
  path: string,
  body: FormData,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: requestHeaders('POST'),
    credentials: 'include',
    body,
  });
  return parseResponse<T>(response);
}
