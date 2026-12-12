import { describe, expect, it } from 'vitest';
import { readPageAddress } from '../../../web/page-address.js';

describe('readPageAddress', () => {
  it('reads the token', () => {
    expect(readPageAddress('#token=secret')).toEqual({ token: 'secret', reviewId: null });
  });

  it('reads the review the address links to', () => {
    expect(readPageAddress('#token=secret&review=review-1')).toEqual({
      token: 'secret',
      reviewId: 'review-1',
    });
  });

  it('reads nothing from an address without a # part', () => {
    expect(readPageAddress('')).toEqual({ token: null, reviewId: null });
  });
});
