import type { AddCommentInput, Result, Review, SendReviewInput } from '../../../src/index.js';
import { addComment, sendReview, startReview } from '../../../src/index.js';

export const STARTED_AT = new Date('2026-01-01T10:00:00Z');
export const COMMENTED_AT = new Date('2026-01-01T10:05:00Z');
export const EDITED_AT = new Date('2026-01-01T10:10:00Z');
export const SENT_AT = new Date('2026-01-01T10:15:00Z');

export function aReview(): Review {
  return startReview({
    id: 'review-1',
    repoPath: '/projects/shop',
    baseRef: 'origin/develop',
    headRef: 'feature/cart',
    firstRoundId: 'round-1',
    startedAt: STARTED_AT,
  });
}

export function aCommentInput(overrides: Partial<AddCommentInput> = {}): AddCommentInput {
  return {
    id: 'comment-1',
    roundId: 'round-1',
    path: 'src/cart.ts',
    side: 'new',
    line: 12,
    codeLine: 'const t = sum(items);',
    body: 'Rename t to total',
    createdAt: COMMENTED_AT,
    ...overrides,
  };
}

export function aReviewWithComment(): Review {
  return expectSuccess(addComment(aReview(), aCommentInput()));
}

export function sent(review: Review, overrides: Partial<SendReviewInput> = {}): Review {
  return sendReview(review, {
    snapshotId: 'snapshot-1',
    nextRoundId: 'round-2',
    sentAt: SENT_AT,
    ...overrides,
  });
}

export function expectSuccess<Value>(result: Result<Value, string>): Value {
  if (!result.ok) throw new Error(`Expected success but failed with "${result.error}"`);
  return result.value;
}
