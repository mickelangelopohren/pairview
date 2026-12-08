import { describe, expect, it } from 'vitest';
import { isOutdated, type Comment } from '../../../src/domain/comment.js';
import { COMMENTED_AT } from '../../support/fixtures/review-fixtures.js';

describe('isOutdated', () => {
  const comment: Comment = {
    id: 'comment-1',
    path: 'src/cart.ts',
    side: 'new',
    line: 12,
    codeLine: 'const t = sum(items);',
    body: 'Rename t to total',
    createdAt: COMMENTED_AT,
    updatedAt: COMMENTED_AT,
  };

  it('is false while the line is unchanged', () => {
    expect(isOutdated(comment, 'const t = sum(items);')).toBe(false);
  });

  it('is true when the line changed', () => {
    expect(isOutdated(comment, 'const total = sum(items);')).toBe(true);
  });

  it('is true when the line no longer exists', () => {
    expect(isOutdated(comment, undefined)).toBe(true);
  });

  it('tells a removed line from an empty one', () => {
    const commentOnEmptyLine = { ...comment, codeLine: '' };

    expect(isOutdated(commentOnEmptyLine, '')).toBe(false);
    expect(isOutdated(commentOnEmptyLine, undefined)).toBe(true);
  });
});
