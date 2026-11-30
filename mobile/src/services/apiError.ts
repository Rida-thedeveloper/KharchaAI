export type ApiErrorCode =
  | 'configuration'
  | 'authentication'
  | 'http'
  | 'validation'
  | 'network'
  | 'timeout'
  | 'invalid_response';

export interface ApiValidationIssue {
  location: Array<string | number>;
  message: string;
  type: string;
}

export interface ApiErrorInfo {
  code: ApiErrorCode;
  message: string;
  /** Safe, endpoint-provided detail for UI flows that can explain it contextually. */
  serverMessage?: string;
  status: number | null;
  validationIssues?: ApiValidationIssue[];
  retryAfterMs?: number | null;
}

export class ApiError extends Error implements ApiErrorInfo {
  readonly code: ApiErrorCode;
  readonly serverMessage?: string;
  readonly status: number | null;
  readonly validationIssues?: ApiValidationIssue[];
  readonly retryAfterMs: number | null;

  constructor(info: ApiErrorInfo) {
    super(info.message);
    this.name = 'ApiError';
    this.code = info.code;
    this.serverMessage = info.serverMessage;
    this.status = info.status;
    this.validationIssues = info.validationIssues;
    this.retryAfterMs = info.retryAfterMs ?? null;
  }
}

function validationIssuesFrom(detail: unknown): ApiValidationIssue[] | undefined {
  if (!Array.isArray(detail)) return undefined;
  const issues = detail.flatMap((item): ApiValidationIssue[] => {
    if (typeof item !== 'object' || item === null) return [];
    const issue = item as Record<string, unknown>;
    return [{
      location: Array.isArray(issue.loc)
        ? issue.loc.filter((part): part is string | number => typeof part === 'string' || typeof part === 'number')
        : [],
      message: typeof issue.msg === 'string' ? issue.msg : 'Invalid value.',
      type: typeof issue.type === 'string' ? issue.type : 'validation_error',
    }];
  });
  return issues.length > 0 ? issues : undefined;
}

export function parseRetryAfterMs(value: string | null, now = Date.now()): number | null {
  if (!value) return null;
  const seconds = Number(value.trim());
  const delay = Number.isFinite(seconds) && seconds >= 0
    ? seconds * 1000
    : Date.parse(value) - now;
  if (!Number.isFinite(delay) || delay <= 0) return null;
  // Ignore malformed/extreme provider values instead of disabling retry indefinitely.
  return Math.min(Math.ceil(delay), 24 * 60 * 60 * 1000);
}

export function createApiError(status: number, body: unknown, headers?: Headers): ApiError {
  const detail = typeof body === 'object' && body !== null
    ? (body as Record<string, unknown>).detail
    : undefined;
  const validationIssues = status === 422 ? validationIssuesFrom(detail) : undefined;
  const serverMessage = typeof detail === 'string' && detail.length <= 240
    && !/(?:gsk_|bearer\s|api[_ -]?key|token\s*[:=])/i.test(detail)
    ? detail
    : undefined;

  return new ApiError({
    code: validationIssues ? 'validation' : 'http',
    message: validationIssues
      ? 'The request contains invalid fields.'
      : status >= 500
        ? `The backend could not complete the request (${status}).`
        : `The request failed (${status}).`,
    serverMessage,
    status,
    validationIssues,
    retryAfterMs: status === 429 ? parseRetryAfterMs(headers?.get('retry-after') ?? null) : null,
  });
}
