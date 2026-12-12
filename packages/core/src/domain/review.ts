import type { FileState } from './file-state.js';
import { fail, succeed, type Result } from './result.js';
import type { OpenRound, SentRound } from './round.js';

export interface ReviewTarget {
  readonly repoPath: string;
  readonly baseRef: string;
  readonly headRef: string;
}

export const REVIEW_STATUS = Object.freeze({ active: 'active', ended: 'ended' });

export type ReviewStatus = (typeof REVIEW_STATUS)[keyof typeof REVIEW_STATUS];

// An ended review is over: it is read-only and never reopened (ADR-004). Its open round keeps
// any unsent comments, but it is never sent.
export interface Review extends ReviewTarget {
  readonly id: string;
  readonly createdAt: Date;
  readonly status: ReviewStatus;
  readonly endedAt: Date | null;
  readonly openRound: OpenRound;
  readonly sentRounds: readonly SentRound[];
  readonly viewedFiles: readonly FileState[];
}

export interface StartReviewInput extends ReviewTarget {
  readonly id: string;
  readonly firstRoundId: string;
  readonly startedAt: Date;
}

export interface SendReviewInput {
  readonly roundId: string;
  readonly snapshotId: string;
  readonly nextRoundId: string;
  readonly sentAt: Date;
}

export interface EndReviewInput {
  readonly endedAt: Date;
  // The user agreed to end it although its open round has comments that were never sent.
  readonly confirmed: boolean;
}

export type FindRoundError = 'round-already-sent' | 'round-not-found';
export type ReviewEnded = 'review-ended';
// Every reason a review cannot change. A new reason goes here, and nowhere else in core.
export type ReadOnlyReview = ReviewEnded;
export type UnsentComments = 'unsent-comments';
export type SendRoundError = ReadOnlyReview | FindRoundError;
export type EndReviewError = ReadOnlyReview | UnsentComments;

export function startReview(input: StartReviewInput): Review {
  return {
    id: input.id,
    repoPath: input.repoPath,
    baseRef: input.baseRef,
    headRef: input.headRef,
    createdAt: input.startedAt,
    status: REVIEW_STATUS.active,
    endedAt: null,
    openRound: {
      status: 'open',
      id: input.firstRoundId,
      number: 1,
      baseSnapshotId: null,
      startedAt: input.startedAt,
      comments: [],
    },
    sentRounds: [],
    viewedFiles: [],
  };
}

// Ended reviews are read-only (ADR-004): every change to a review goes through here.
export function changeActiveReview<Failure>(
  review: Review,
  change: (activeReview: Review) => Result<Review, Failure>,
): Result<Review, ReadOnlyReview | Failure> {
  if (isEnded(review)) return fail('review-ended');

  return change(review);
}

export function sendReview(review: Review, input: SendReviewInput): Result<Review, SendRoundError> {
  return changeActiveReview(review, (activeReview) => sendOpenRound(activeReview, input));
}

function sendOpenRound(review: Review, input: SendReviewInput): Result<Review, FindRoundError> {
  const roundError = findRoundError(review, input.roundId);
  if (roundError !== null) return fail(roundError);

  const sentRound: SentRound = {
    ...review.openRound,
    status: 'sent',
    snapshotId: input.snapshotId,
    sentAt: input.sentAt,
  };

  const nextRound: OpenRound = {
    status: 'open',
    id: input.nextRoundId,
    number: sentRound.number + 1,
    baseSnapshotId: sentRound.snapshotId,
    startedAt: input.sentAt,
    comments: [],
  };

  return succeed({
    ...review,
    openRound: nextRound,
    sentRounds: [...review.sentRounds, sentRound],
  });
}

export function endReview(review: Review, input: EndReviewInput): Result<Review, EndReviewError> {
  return changeActiveReview(review, (activeReview) => markEnded(activeReview, input));
}

function markEnded(review: Review, input: EndReviewInput): Result<Review, UnsentComments> {
  const needsConfirmation = hasUnsentComments(review) && !input.confirmed;
  if (needsConfirmation) return fail('unsent-comments');

  return succeed({ ...review, status: REVIEW_STATUS.ended, endedAt: input.endedAt });
}

export function isEnded(review: Review): boolean {
  return review.status === REVIEW_STATUS.ended;
}

export function hasUnsentComments(review: Review): boolean {
  return review.openRound.comments.length > 0;
}

export function findRoundError(review: Review, roundId: string): FindRoundError | null {
  if (review.openRound.id === roundId) return null;

  const wasSent = review.sentRounds.some((round) => round.id === roundId);
  return wasSent ? 'round-already-sent' : 'round-not-found';
}
