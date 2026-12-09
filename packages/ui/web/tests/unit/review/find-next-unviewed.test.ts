import { describe, expect, it } from 'vitest';
import { findNextUnviewed } from '../../../src/review/find-next-unviewed.js';

const files = [
  { path: 'a', viewed: false },
  { path: 'b', viewed: true },
  { path: 'c', viewed: false },
];

describe('findNextUnviewed', () => {
  it('finds the next file below, skipping viewed ones', () => {
    expect(findNextUnviewed(files, 'a')?.path).toBe('c');
  });

  it('continues from the top after the last file', () => {
    expect(findNextUnviewed(files, 'c')?.path).toBe('a');
  });

  it('starts from the top when no file is on screen', () => {
    expect(findNextUnviewed(files, null)?.path).toBe('a');
  });

  it('finds nothing when every file was viewed', () => {
    expect(findNextUnviewed([{ path: 'a', viewed: true }], 'a')).toBeNull();
  });
});
