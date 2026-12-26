import { addCommentBody, changeSettingsBody, openReviewBody } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { ApiError } from '../../../src/server/api-error.js';
import { checkRequestPart } from '../../../src/server/validate-request.js';

function errorOf(schema: z.ZodType, data: unknown): ApiError {
  try {
    checkRequestPart(schema, data, 'body');
  } catch (error) {
    if (error instanceof ApiError) return error;
  }

  throw new Error('expected an ApiError');
}

const VALID_COMMENT = Object.freeze({
  roundId: 'round',
  path: 'greet.js',
  side: 'new',
  line: 6,
  codeLines: ['  return name;'],
  body: 'Rename this.',
});

describe('checkRequestPart', () => {
  it('returns a valid part as it is', () => {
    expect(checkRequestPart(addCommentBody, VALID_COMMENT, 'body')).toEqual(VALID_COMMENT);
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

  it('refuses lines in a comment on the whole file', () => {
    const { details } = errorOf(addCommentBody, { ...VALID_COMMENT, wholeFile: true }).response;

    expect(details?.map(({ field }) => field)).toEqual(['side', 'line', 'codeLines']);
  });

  it('refuses a comment that is on no lines and not on the whole file', () => {
    const comment = { roundId: 'round', path: 'greet.js', body: 'Rename this.' };

    const { details } = errorOf(addCommentBody, comment).response;

    expect(details?.map(({ field }) => field)).toEqual(['side', 'line', 'codeLines']);
  });

  it('reports a rule on the whole request with an empty field', () => {
    const { details } = errorOf(changeSettingsBody, {}).response;

    expect(details).toEqual([{ field: '', message: 'must name at least one setting' }]);
  });
});
