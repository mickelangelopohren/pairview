import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClientError } from '../../../src/client/client-error.js';
import { describeError } from '../../../src/common/describe-error.js';

const logError = vi.spyOn(console, 'error').mockReturnValue();

afterEach(() => {
  logError.mockClear();
});

describe('describeError', () => {
  it('shows the message of an expected error', () => {
    expect(describeError(new ClientError('This folder does not exist.'))).toBe(
      'This folder does not exist.',
    );
    expect(logError).not.toHaveBeenCalled();
  });

  it('logs an unexpected error instead of showing it', () => {
    const error = new Error('secret detail');

    expect(describeError(error)).not.toContain('secret detail');
    expect(logError).toHaveBeenCalledWith(error);
  });
});
