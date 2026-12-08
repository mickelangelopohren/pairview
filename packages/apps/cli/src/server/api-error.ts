import type { ErrorResponse } from '@pairview/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly response: ErrorResponse,
  ) {
    super(response.message);
    this.name = 'ApiError';
  }
}
