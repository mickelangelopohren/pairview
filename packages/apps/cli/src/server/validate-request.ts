import type { ErrorDetail } from '@pairview/shared';
import type { FastifySchemaCompiler } from 'fastify';
import type { z } from 'zod';
import { ApiError } from './api-error.js';
import { HTTP_STATUS } from './http-status.js';

// Fastify asks for one check per part of a route (params, querystring, body), given its schema.
export const compileRequestCheck: FastifySchemaCompiler<z.ZodType> =
  ({ schema, httpPart = 'request' }) =>
  (data) => {
    const result = schema.safeParse(data);

    if (result.success) return { value: result.data };

    return { error: describeInvalidRequest(result.error, httpPart) };
  };

function describeInvalidRequest(error: z.ZodError, part: string): ApiError {
  const details = error.issues.flatMap(describeIssue);
  const message = details.map(({ field, message }) => `${part}/${field} ${message}`).join(', ');

  return new ApiError(HTTP_STATUS.BAD_REQUEST, { code: 'invalid-request', message, details });
}

// Zod reports unknown fields together, on the object around them.
function describeIssue(issue: z.core.$ZodIssue): ErrorDetail[] {
  const path = issue.path.map(String);

  if (issue.code !== 'unrecognized_keys')
    return [{ field: path.join('.'), message: issue.message }];

  return issue.keys.map((key) => ({ field: [...path, key].join('.'), message: 'is not allowed' }));
}
