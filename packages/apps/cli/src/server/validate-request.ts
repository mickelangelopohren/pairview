import type { ErrorDetail } from '@pairview/shared';
import type { z } from 'zod';
import { ApiError } from './api-error.js';
import { HTTP_STATUS } from './http-status.js';

export type RequestPart = 'params' | 'querystring' | 'body';

// Returns the part as the schema reads it; throws an ApiError naming each invalid field.
export function checkRequestPart(schema: z.ZodType, data: unknown, part: RequestPart): unknown {
  const result = schema.safeParse(data);

  if (!result.success) throw describeInvalidRequest(result.error, part);

  return result.data;
}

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
