import { GitUnavailableError } from '@pairview/git-cli';
import { ApiError } from './api-error.js';
import { HTTP_STATUS } from './http-status.js';

// Any other error is a failure the user cannot fix, sent without its details.
export function describeError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (error instanceof GitUnavailableError) {
    const { message } = error;

    return new ApiError(HTTP_STATUS.SERVICE_UNAVAILABLE, { code: 'git-unavailable', message });
  }

  return createInternalError();
}

export function createRouteNotFoundError(): ApiError {
  return new ApiError(HTTP_STATUS.NOT_FOUND, {
    code: 'route-not-found',
    message: 'This address does not exist.',
  });
}

// The real message could reveal private details, so it only goes to the terminal.
function createInternalError(): ApiError {
  return new ApiError(HTTP_STATUS.INTERNAL_ERROR, {
    code: 'internal-error',
    message: 'Something went wrong. See the terminal for details.',
  });
}
