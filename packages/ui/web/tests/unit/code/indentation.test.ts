import { describe, expect, it } from 'vitest';
import { fillBlankIndents, findIndentStep, measureIndent } from '../../../src/code/indentation.js';

describe('measureIndent', () => {
  it('counts spaces, with a tab as four', () => {
    expect(measureIndent('  \tx')).toBe(6);
  });

  it('has no answer for blank lines', () => {
    expect(measureIndent('   ')).toBeNull();
  });
});

describe('findIndentStep', () => {
  it('finds the smallest indentation', () => {
    expect(findIndentStep(['a', '    b', '        c'])).toBe(4);
  });

  it('ignores the lines of block comments', () => {
    expect(findIndentStep(['/*', '  * text', '    code'])).toBe(4);
  });

  it('uses two when nothing is indented', () => {
    expect(findIndentStep(['a'])).toBe(2);
  });
});

describe('fillBlankIndents', () => {
  it('gives blank lines the smaller indentation around them', () => {
    expect(fillBlankIndents([4, null, 2, null])).toEqual([4, 2, 2, 0]);
  });
});
