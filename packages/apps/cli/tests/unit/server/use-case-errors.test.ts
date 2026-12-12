import { fail, succeed } from '@pairview/core';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../src/server/api-error.js';
import { unwrap } from '../../../src/server/use-case-errors.js';

function errorOf(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }

  return null;
}

describe('unwrap', () => {
  it('returns the value of a success', () => {
    expect(unwrap(succeed('review'))).toBe('review');
  });

  it('turns a change to an ended review into a conflict', () => {
    const error = errorOf(() => unwrap(fail('review-ended')));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      response: {
        code: 'review-ended',
        message: 'The review has ended, so it can no longer change.',
      },
    });
  });
});
