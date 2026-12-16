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

// What the user wrote for the agent when approving; empty when they wrote nothing.
export interface Approval {
  readonly message: string;
}

// An ended review is over: it is read-only and never reopened (ADR-004). Its open round keeps
// any unsent comments, but it is never sent.
export interface Review extends ReviewTarget {
  readonly id: string;
  readonly createdAt: Date;
  readonly status: ReviewStatus;
  readonly endedAt: Date | null;
  // Null while the review is active, and when it ended without an approval (ADR-006).
  readonly approval: Approval | null;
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
  readonly allowUnsentComments: boolean;
}

export interface ApproveReviewInput extends EndReviewInput {
  readonly message: string;
}

export type FindRoundError = 'round-already-sent' | 'round-not-found';
export type ReviewEnded = 'review-ended';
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
    approval: null,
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
  const needsConfirmation = hasUnsentComments(review) && !input.allowUnsentComments;
  if (needsConfirmation) return fail('unsent-comments');

  return succeed({ ...review, status: REVIEW_STATUS.ended, endedAt: input.endedAt });
}

// Approving is the other way to end a review: it also says that the user accepts the changes.
export function approveReview(
  review: Review,
  input: ApproveReviewInput,
): Result<Review, EndReviewError> {
  const ended = endReview(review, input);
  if (!ended.ok) return ended;

  const approval = { message: input.message.trim() };

  return succeed({ ...ended.value, approval });
}

export function isEnded(review: Review): boolean {
  return review.status === REVIEW_STATUS.ended;
}

export function isApproved(review: Review): boolean {
  return review.approval !== null;
}

export function hasUnsentComments(review: Review): boolean {
  return review.openRound.comments.length > 0;
}

export function findRoundError(review: Review, roundId: string): FindRoundError | null {
  if (review.openRound.id === roundId) return null;

  const wasSent = review.sentRounds.some((round) => round.id === roundId);
  return wasSent ? 'round-already-sent' : 'round-not-found';
}
