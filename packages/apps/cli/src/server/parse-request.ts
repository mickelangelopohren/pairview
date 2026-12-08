import type { ErrorDetail } from '@pairview/shared';
import type { z } from 'zod';
import { ApiError } from './api-error.js';
import { HTTP_STATUS } from './http-status.js';

export function parseRequest<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): z.infer<Schema> {
  const result = schema.safeParse(input);

  if (result.success) return result.data;

  throw new ApiError(HTTP_STATUS.BAD_REQUEST, {
    code: 'invalid-request',
    message: 'The request is not valid.',
    details: result.error.issues.map(describeIssue),
  });
}

function describeIssue({ path, message }: z.core.$ZodIssue): ErrorDetail {
  return { field: path.join('.'), message };
}
