import { addCommentBody, changeSettingsBody, openReviewBody } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { ApiError } from '../../../src/server/api-error.js';
import { compileRequestCheck } from '../../../src/server/validate-request.js';

function check(schema: z.ZodType, data: unknown): unknown {
  const checkBody = compileRequestCheck({ schema, method: 'POST', url: '/test', httpPart: 'body' });

  return checkBody(data);
}

function errorOf(schema: z.ZodType, data: unknown): ApiError {
  const { error } = check(schema, data) as { error: unknown };

  if (!(error instanceof ApiError)) throw new Error('expected an ApiError');

  return error;
}

const VALID_COMMENT = Object.freeze({
  roundId: 'round',
  path: 'greet.js',
  side: 'new',
  line: 6,
  codeLines: ['  return name;'],
  body: 'Rename this.',
});

describe('compileRequestCheck', () => {
  it('passes a valid request on as it is', () => {
    expect(check(addCommentBody, VALID_COMMENT)).toEqual({ value: VALID_COMMENT });
  });

  it('refuses an invalid request with status 400', () => {
    const error = errorOf(openReviewBody, { repoId: 'x', baseRef: 'main\0', headRef: 'feature' });

    expect(error.status).toBe(400);
    expect(error.response.code).toBe('invalid-request');
  });

  it('names the part of the request and the field in the message', () => {
    const error = errorOf(openReviewBody, { repoId: 'x', baseRef: 'main' });

    expect(error.message).toMatch(/^body\/headRef /);
  });

  it('reports each unknown field on its own', () => {
    const request = { repoId: 'x', baseRef: 'main', headRef: 'feature', extra: 1, other: 2 };

    const { details } = errorOf(openReviewBody, request).response;

    expect(details).toEqual([
      { field: 'extra', message: 'is not allowed' },
      { field: 'other', message: 'is not allowed' },
    ]);
  });

  it('joins the path of a nested field with dots', () => {
    const { details } = errorOf(addCommentBody, { ...VALID_COMMENT, codeLines: [1] }).response;

    expect(details).toMatchObject([{ field: 'codeLines.0' }]);
  });

  it('reports a rule on the whole request with an empty field', () => {
    const { details } = errorOf(changeSettingsBody, {}).response;

    expect(details).toEqual([{ field: '', message: 'must name at least one setting' }]);
  });
});
