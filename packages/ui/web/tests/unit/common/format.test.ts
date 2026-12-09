import { describe, expect, it } from 'vitest';
import { formatCount, formatLines } from '../../../src/common/format.js';

describe('formatCount', () => {
  it.each([
    [0, '0 comments'],
    [1, '1 comment'],
    [2, '2 comments'],
  ])('writes %i as %s', (count, text) => {
    expect(formatCount(count, 'comment')).toBe(text);
  });
});

describe('formatLines', () => {
  it('names a single line', () => {
    expect(formatLines(3, 3)).toBe('Line 3');
  });

  it('names the first and last of several lines', () => {
    expect(formatLines(3, 5)).toBe('Lines 3 to 5');
  });
});
