import { describe, expect, it } from 'vitest';
import { placeComments } from '../../../src/file/place-comments.js';
import {
  createComment,
  createDiff,
  createWholeFileComment,
} from '../../support/fixtures/review-fixtures.js';

const diff = createDiff();

describe('placeComments', () => {
  it('puts a comment under its last line', () => {
    const comment = createComment({ line: 1, codeLines: ['one', 'two'] });

    const { inline, above } = placeComments(diff, [comment], 'diff');

    expect(inline.newFile).toEqual({ 2: { data: [comment], fromLine: 1 } });
    expect(above).toEqual([]);
  });

  it('groups the comments that end on the same line', () => {
    const first = createComment({ id: 'first' });
    const second = createComment({ id: 'second', line: 1, codeLines: ['one', 'two'] });

    const { inline } = placeComments(diff, [first, second], 'diff');

    expect(inline.newFile).toEqual({ 2: { data: [first, second], fromLine: 1 } });
  });

  it('keeps the two sides apart', () => {
    const comment = createComment({ side: 'old' });

    const { inline } = placeComments(diff, [comment], 'diff');

    expect(inline.oldFile).toEqual({ 2: { data: [comment], fromLine: 2 } });
    expect(inline.newFile).toEqual({});
  });

  it('shows outdated comments above the code', () => {
    const comment = createComment({ outdated: true });

    expect(placeComments(diff, [comment], 'diff').above).toEqual([comment]);
  });

  it('shows a comment above when the diff does not include its line', () => {
    const comment = createComment({ line: 4, codeLines: ['four'] });

    expect(placeComments(diff, [comment], 'diff').above).toEqual([comment]);
    expect(placeComments(diff, [comment], 'file').above).toEqual([]);
  });

  it.each(['diff', 'file'] as const)('shows a comment on the whole file above, in %s', (mode) => {
    const comment = createWholeFileComment();

    const { inline, above } = placeComments(diff, [comment], mode);

    expect(above).toEqual([comment]);
    expect(inline).toEqual({ oldFile: {}, newFile: {} });
  });

  it('shows comments on removed lines above the whole file', () => {
    const comment = createComment({ side: 'old' });

    expect(placeComments(diff, [comment], 'file').above).toEqual([comment]);
  });
});
