import { describe, expect, it } from 'vitest';
import { isOutdated, type Comment } from '../../../src/domain/comment.js';
import { COMMENTED_AT } from '../../support/fixtures/review-fixtures.js';

describe('isOutdated', () => {
  const comment: Comment = {
    id: 'comment-1',
    path: 'src/cart.ts',
    side: 'new',
    line: 12,
    codeLines: ['const t = sum(items);'],
    body: 'Rename t to total',
    createdAt: COMMENTED_AT,
    updatedAt: COMMENTED_AT,
  };

  function linesFrom12(...texts: readonly string[]): readonly string[] {
    const linesBefore = Array.from({ length: 11 }, () => 'other');

    return [...linesBefore, ...texts];
  }

  it('is false while the line is unchanged', () => {
    expect(isOutdated(comment, linesFrom12('const t = sum(items);', 'other'))).toBe(false);
  });

  it('is true when the line changed', () => {
    expect(isOutdated(comment, linesFrom12('const total = sum(items);'))).toBe(true);
  });

  it('is true when the line no longer exists', () => {
    expect(isOutdated(comment, linesFrom12())).toBe(true);
  });

  it('tells a removed line from an empty one', () => {
    const commentOnEmptyLine = { ...comment, codeLines: [''] };

    expect(isOutdated(commentOnEmptyLine, linesFrom12(''))).toBe(false);
    expect(isOutdated(commentOnEmptyLine, linesFrom12())).toBe(true);
  });

  it('is true when any of several lines changed', () => {
    const commentOnTwoLines = { ...comment, codeLines: ['one', 'two'] };

    expect(isOutdated(commentOnTwoLines, linesFrom12('one', 'two'))).toBe(false);
    expect(isOutdated(commentOnTwoLines, linesFrom12('one', 'changed'))).toBe(true);
    expect(isOutdated(commentOnTwoLines, linesFrom12('one'))).toBe(true);
  });
});
