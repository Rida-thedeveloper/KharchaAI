import type { ApiErrorInfo } from './apiError';
import { ApiError, createApiError } from './apiError';

const API_PREFIX = '/api/v1';
// Firestore's first local connection can take longer while credentials and the
// gRPC channel initialize. Leave enough time for that cold-start request.
const DEFAULT_TIMEOUT_MS = 60_000;

export type IdTokenProvider = () => Promise<string | null | undefined>;
export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  query?: Record<string, string | number | boolean | null | undefined>;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export interface ApiClient {
  get<T>(path: string, options?: RequestOptions): Promise<T>;
  post<T, TBody = unknown>(path: string, body?: TBody, options?: RequestOptions): Promise<T>;
  patch<T, TBody = unknown>(path: string, body?: TBody, options?: RequestOptions): Promise<T>;
  delete<T = void>(path: string, options?: RequestOptions): Promise<T>;
  upload<T>(path: string, formData: FormData, options?: RequestOptions): Promise<T>;
}

let idTokenProvider: IdTokenProvider | undefined;

/** Register the app's real Firebase ID-token getter when Firebase is configured. */
export function setIdTokenProvider(provider?: IdTokenProvider): void {
  idTokenProvider = provider;
}

function getApiBaseUrl(): string {
  const configuredUrl = process.env.EXPO_PUBLIC_BACKEND_URL?.trim();
  if (!configuredUrl) {
    throw new ApiError({
      code: 'configuration',
      message: 'EXPO_PUBLIC_BACKEND_URL is not configured.',
      status: null,
    });
  }

  const origin = configuredUrl.replace(/\/+$/, '').replace(/\/api(?:\/v1)?$/i, '');
  return `${origin}${API_PREFIX}`;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const normalizedPath = path.replace(/^\/+/, '');
  if (/^api\/v1(?:\/|$)/i.test(normalizedPath)) {
    throw new ApiError({
      code: 'configuration',
      message: `Pass an endpoint relative to ${API_PREFIX}; do not include the API prefix.`,
      status: null,
    });
  }

  const url = new URL(`${getApiBaseUrl()}/${normalizedPath}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== null && value !== undefined) url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function isFormData(value: unknown): value is FormData {
  return typeof FormData !== 'undefined' && value instanceof FormData;
}

async function request<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<T> {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      reject(new ApiError({
        code: 'timeout',
        message: `Request timed out after ${timeoutMs} ms.`,
        status: null,
      }));
    }, timeoutMs);
  });

  try {
    const operation = performRequest<T>(method, path, body, options, controller, timeoutMs);
    return await Promise.race([operation, timeout]);
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

async function performRequest<T>(
  method: HttpMethod,
  path: string,
  body: unknown,
  options: RequestOptions,
  controller: AbortController,
  timeoutMs: number,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'ngrok-skip-browser-warning': 'true',
  };
  for (const [name, value] of Object.entries(options.headers ?? {})) {
    if (name.toLowerCase() !== 'authorization') headers[name] = value;
  }
  if (!idTokenProvider) {
    throw new ApiError({
      code: 'authentication',
      message: 'Sign in before requesting protected KharchaAI data.',
      status: null,
    });
  }

  let token: string | null | undefined;
  try {
    token = await idTokenProvider();
  } catch {
    throw new ApiError({
      code: 'authentication',
      message: 'Could not obtain an authentication token.',
      status: null,
    });
  }
  if (!token) {
    throw new ApiError({
      code: 'authentication',
      message: 'Sign in before requesting protected KharchaAI data.',
      status: null,
    });
  }
  headers.Authorization = `Bearer ${token}`;

  const formDataBody = isFormData(body);
  if (formDataBody) {
    for (const name of Object.keys(headers)) {
      if (name.toLowerCase() === 'content-type') delete headers[name];
    }
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const url = buildUrl(path, options.query);
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : formDataBody ? body : JSON.stringify(body),
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError({ code: 'timeout', message: `Request timed out after ${timeoutMs} ms.`, status: null });
    }
    throw new ApiError({
      code: 'network',
      message: 'Could not reach the KharchaAI backend. Check the connection and backend URL.',
      status: null,
    });
  }

  if (response.status === 204 || response.headers.get('content-length') === '0') {
    if (!response.ok) throw createApiError(response.status, undefined, response.headers);
    return undefined as T;
  }

  let responseText: string;
  try {
    responseText = await response.text();
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError({ code: 'timeout', message: `Request timed out after ${timeoutMs} ms.`, status: null });
    }
    throw new ApiError({
      code: 'network',
      message: 'Could not read the response from the KharchaAI backend.',
      status: response.status,
    });
  }
  if (responseText.trim() === '') {
    if (!response.ok) throw createApiError(response.status, undefined, response.headers);
    return undefined as T;
  }

  let responseBody: unknown;
  try {
    responseBody = JSON.parse(responseText);
  } catch {
    if (!response.ok) throw createApiError(response.status, undefined, response.headers);
    throw new ApiError({
      code: 'invalid_response',
      message: 'The backend returned an unreadable response.',
      status: response.status,
    });
  }

  if (!response.ok) throw createApiError(response.status, responseBody, response.headers);
  return responseBody as T;
}

export const apiClient: ApiClient = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, undefined, options),
  post: <T, TBody = unknown>(path: string, body?: TBody, options?: RequestOptions) =>
    request<T>('POST', path, body, options),
  patch: <T, TBody = unknown>(path: string, body?: TBody, options?: RequestOptions) =>
    request<T>('PATCH', path, body, options),
  delete: <T = void>(path: string, options?: RequestOptions) => request<T>('DELETE', path, undefined, options),
  upload: <T>(path: string, formData: FormData, options?: RequestOptions) =>
    request<T>('POST', path, formData, options),
};

export { ApiError };
export type { ApiErrorInfo };
