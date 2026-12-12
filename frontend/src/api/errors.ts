export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }

  static fromBody(status: number, body: unknown): ApiError {
    const detail = (body as { detail?: unknown } | null)?.detail;

    if (Array.isArray(detail)) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of detail as { loc?: unknown[]; msg?: string }[]) {
        const fieldName = String(issue.loc?.[issue.loc.length - 1] ?? 'form');
        fieldErrors[fieldName] = issue.msg ?? 'Niepoprawna wartość';
      }
      return new ApiError(status, 'Popraw zaznaczone pola.', fieldErrors);
    }

    if (typeof detail === 'string') return new ApiError(status, detail);
    return new ApiError(status, `Błąd serwera (${status})`);
  }
}

export function toApiError(caught: unknown): ApiError {
  if (caught instanceof ApiError) return caught;
  const message = caught instanceof Error ? caught.message : 'Nieznany błąd';
  return new ApiError(0, `Brak połączenia z serwerem: ${message}`);
}
