import { describe, expect, it } from 'vitest';
import { readSaved, save } from '../../../src/common/storage.js';

describe('saved values', () => {
  it('reads what was saved', () => {
    save(localStorage, 'key', { width: 300 });

    expect(readSaved(localStorage, 'key')).toEqual({ width: 300 });
  });

  it('has nothing before saving', () => {
    expect(readSaved(localStorage, 'key')).toBeNull();
  });

  it('ignores damaged values', () => {
    localStorage.setItem('key', '{damaged');

    expect(readSaved(localStorage, 'key')).toBeNull();
  });
});
