import type { LineRange } from '../../../src/domain/comment.js';
import { addComment, type AddCommentInput } from '../../../src/domain/review-comments.js';
import {
  approveReview,
  endReview,
  sendReview,
  startReview,
  type Review,
  type ReviewTarget,
  type SendReviewInput,
} from '../../../src/domain/review.js';
import type { Result } from '../../../src/domain/result.js';

export const STARTED_AT = new Date('2026-01-01T10:00:00Z');
export const COMMENTED_AT = new Date('2026-01-01T10:05:00Z');
export const EDITED_AT = new Date('2026-01-01T10:10:00Z');
export const SENT_AT = new Date('2026-01-01T10:15:00Z');
export const ENDED_AT = new Date('2026-01-01T10:20:00Z');

export const TARGET: ReviewTarget = {
  repoPath: '/projects/shop',
  baseRef: 'origin/develop',
  headRef: 'feature/cart',
};

export function aReview(): Review {
  return startReview({
    id: 'review-1',
    ...TARGET,
    firstRoundId: 'round-1',
    startedAt: STARTED_AT,
  });
}

type LineCommentInput = Extract<AddCommentInput, LineRange>;

export function aCommentInput(overrides: Partial<LineCommentInput> = {}): LineCommentInput {
  return {
    id: 'comment-1',
    roundId: 'round-1',
    path: 'src/cart.ts',
    side: 'new',
    line: 12,
    codeLines: ['const t = sum(items);'],
    body: 'Rename t to total',
    createdAt: COMMENTED_AT,
    ...overrides,
  };
}

export function aReviewWithComment(): Review {
  return expectSuccess(addComment(aReview(), aCommentInput()));
}

export function sent(review: Review, overrides: Partial<SendReviewInput> = {}): Review {
  return expectSuccess(
    sendReview(review, {
      roundId: review.openRound.id,
      snapshotId: 'snapshot-1',
      nextRoundId: 'round-2',
      sentAt: SENT_AT,
      ...overrides,
    }),
  );
}

export function ended(review: Review): Review {
  return expectSuccess(endReview(review, { endedAt: ENDED_AT, allowUnsentComments: true }));
}

export function approved(review: Review, message = 'Open the PR'): Review {
  const approval = { message, endedAt: ENDED_AT, allowUnsentComments: true };

  return expectSuccess(approveReview(review, approval));
}

export function expectSuccess<Value>(result: Result<Value, string>): Value {
  if (!result.ok) throw new Error(`Expected success but failed with "${result.error}"`);
  return result.value;
}
