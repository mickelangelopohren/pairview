import { describe, expect, it } from 'vitest';
import { findWordStarts, readWord } from '../../../src/code/same-word.js';

describe('readWord', () => {
  it('reads a name', () => {
    expect(readWord('total_$2')).toBe('total_$2');
  });

  it('reads a word in any alphabet', () => {
    expect(readWord('preço')).toBe('preço');
  });

  it('ignores the space a double click can take', () => {
    expect(readWord('total ')).toBe('total');
  });

  it('has no word when more than one is selected', () => {
    expect(readWord('cart.total')).toBeNull();
  });

  it('has no word when nothing is selected', () => {
    expect(readWord('')).toBeNull();
  });
});

describe('findWordStarts', () => {
  it('finds every use of the word', () => {
    expect(findWordStarts('total = total + 1', 'total')).toEqual([0, 8]);
  });

  it('skips the word inside a longer name', () => {
    expect(findWordStarts('subtotal totals total_2 $total total', 'total')).toEqual([31]);
  });

  it('tells capital letters apart', () => {
    expect(findWordStarts('Total total', 'total')).toEqual([6]);
  });

  it('finds nothing when the word is not used', () => {
    expect(findWordStarts('price', 'total')).toEqual([]);
  });
});
