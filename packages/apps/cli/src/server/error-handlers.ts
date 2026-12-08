import type { ErrorResponse } from '@pairview/shared';
import type { FastifyInstance } from 'fastify';
import { ApiError } from './api-error.js';
import { describeInvalidFields } from './describe-invalid-fields.js';
import { HTTP_STATUS } from './http-status.js';

export function registerErrorHandlers(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    const { status, response } = describeError(error);

    if (status >= HTTP_STATUS.INTERNAL_ERROR) request.log.error(error);

    return reply.status(status).send(response);
  });

  app.setNotFoundHandler((_request, reply) => {
    const response: ErrorResponse = {
      code: 'route-not-found',
      message: 'This address does not exist.',
    };

    return reply.status(HTTP_STATUS.NOT_FOUND).send(response);
  });
}

function describeError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  return describeFastifyError(error) ?? createInternalError();
}

// Fastify rejects invalid requests, such as malformed JSON, with its own errors.
function describeFastifyError(error: unknown): ApiError | null {
  if (!(error instanceof Error) || !('statusCode' in error)) return null;

  const status = Number(error.statusCode);
  const isClientError = status >= HTTP_STATUS.BAD_REQUEST && status < HTTP_STATUS.INTERNAL_ERROR;

  if (!isClientError) return null;

  const details = describeInvalidFields(error);

  return new ApiError(status, { code: 'invalid-request', message: error.message, details });
}

// The real message could reveal private details, so it only goes to the log.
function createInternalError(): ApiError {
  return new ApiError(HTTP_STATUS.INTERNAL_ERROR, {
    code: 'internal-error',
    message: 'Something went wrong. See the terminal for details.',
  });
}
