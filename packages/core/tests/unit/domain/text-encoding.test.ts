import { describe, expect, it } from 'vitest';
import { isNewEncoding, type TextEncoding } from '../../../src/domain/text-encoding.js';

describe('isNewEncoding', () => {
  it.each<[TextEncoding | null, TextEncoding | null, boolean]>([
    ['older', 'utf-8', true],
    ['older', 'utf-16', true],
    ['utf-8', 'utf-16', true],
    ['ascii', 'utf-16', true],
    ['ascii', 'utf-8', false],
    ['ascii', 'older', false],
    ['utf-8', 'utf-8', false],
    ['older', 'older', false],
    [null, 'utf-8', false],
  ])('compares %s with %s, in both directions', (one, other, expected) => {
    expect(isNewEncoding(one, other)).toBe(expected);
    expect(isNewEncoding(other, one)).toBe(expected);
  });
});
