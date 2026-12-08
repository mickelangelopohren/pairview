import { describe, expect, it } from 'vitest';
import { splitLines } from '../../../src/domain/file-version.js';
import { binaryFile, textFile } from '../../support/fixtures/snapshot-fixtures.js';

describe('splitLines', () => {
  it.each([
    ['', []],
    ['\n', ['']],
    ['one', ['one']],
    ['one\n', ['one']],
    ['one\ntwo', ['one', 'two']],
    ['one\n\n', ['one', '']],
  ])('splits %j into %j', (text, lines) => {
    expect(splitLines(textFile(text))).toEqual(lines);
  });

  it('finds no lines in a missing or binary file', () => {
    expect(splitLines(null)).toEqual([]);
    expect(splitLines(binaryFile('hash-1'))).toEqual([]);
  });
});
