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
  status: number | null;
  validationIssues?: ApiValidationIssue[];
}

export class ApiError extends Error implements ApiErrorInfo {
  readonly code: ApiErrorCode;
  readonly status: number | null;
  readonly validationIssues?: ApiValidationIssue[];

  constructor(info: ApiErrorInfo) {
    super(info.message);
    this.name = 'ApiError';
    this.code = info.code;
    this.status = info.status;
    this.validationIssues = info.validationIssues;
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

export function createApiError(status: number, body: unknown): ApiError {
  const detail = typeof body === 'object' && body !== null
    ? (body as Record<string, unknown>).detail
    : undefined;
  const validationIssues = status === 422 ? validationIssuesFrom(detail) : undefined;

  return new ApiError({
    code: validationIssues ? 'validation' : 'http',
    message: validationIssues
      ? 'The request contains invalid fields.'
      : status >= 500
        ? `The backend could not complete the request (${status}).`
        : `The request failed (${status}).`,
    status,
    validationIssues,
  });
}
