import type { ReviewResponse } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import { countComments, getCommentsKey } from '../../../src/file/file-source.js';
import { createReview, createSentReview } from '../../support/fixtures/review-fixtures.js';

type RoundComment = ReviewResponse['openRound']['comments'][number];

const DATE = '2026-01-01T00:00:00.000Z';
const LATER = '2026-01-02T00:00:00.000Z';

function createRoundComment(id: string, path: string, updatedAt = DATE): RoundComment {
  return {
    id,
    path,
    side: 'new',
    line: 1,
    codeLines: ['one'],
    body: 'Why?',
    createdAt: DATE,
    updatedAt,
  };
}

function withOpenComments(
  review: ReviewResponse,
  comments: readonly RoundComment[],
): ReviewResponse {
  return { ...review, openRound: { ...review.openRound, comments } };
}

function withSentComments(comments: readonly RoundComment[]): ReviewResponse {
  const review = createSentReview();
  const sentRounds = review.sentRounds.map((round) => ({ ...round, comments }));

  return { ...review, sentRounds };
}

describe('getCommentsKey', () => {
  it('is empty for a file with no comments', () => {
    expect(getCommentsKey(createReview(), 'a.ts')).toBe('');
  });

  it('only counts the comments of the file', () => {
    const comments = [createRoundComment('one', 'a.ts'), createRoundComment('two', 'b.ts')];
    const review = withOpenComments(createReview(), comments);

    expect(getCommentsKey(review, 'a.ts')).toBe(`one@${DATE}`);
  });

  it('counts the comments of sent rounds too', () => {
    const sentReview = withSentComments([createRoundComment('sent', 'a.ts')]);
    const review = withOpenComments(sentReview, [createRoundComment('open', 'a.ts')]);

    expect(getCommentsKey(review, 'a.ts')).toBe(`sent@${DATE} open@${DATE}`);
  });

  it('changes when a comment is edited', () => {
    const review = withOpenComments(createReview(), [createRoundComment('one', 'a.ts')]);
    const edited = withOpenComments(createReview(), [createRoundComment('one', 'a.ts', LATER)]);

    expect(getCommentsKey(edited, 'a.ts')).not.toBe(getCommentsKey(review, 'a.ts'));
  });
});

describe('countComments', () => {
  it.each([
    ['', 0],
    [`one@${DATE}`, 1],
    [`one@${DATE} two@${DATE}`, 2],
  ])('counts the comments in "%s"', (commentsKey, count) => {
    expect(countComments(commentsKey)).toBe(count);
  });
});
