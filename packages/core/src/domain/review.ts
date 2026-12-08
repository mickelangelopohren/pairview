import type { FileState } from './file-state.js';
import { fail, succeed, type Result } from './result.js';
import type { OpenRound, SentRound } from './round.js';

export interface ReviewTarget {
  readonly repoPath: string;
  readonly baseRef: string;
  readonly headRef: string;
}

export interface Review extends ReviewTarget {
  readonly id: string;
  readonly createdAt: Date;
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

export type FindRoundError = 'round-already-sent' | 'round-not-found';

export function startReview(input: StartReviewInput): Review {
  return {
    id: input.id,
    repoPath: input.repoPath,
    baseRef: input.baseRef,
    headRef: input.headRef,
    createdAt: input.startedAt,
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

export function sendReview(review: Review, input: SendReviewInput): Result<Review, FindRoundError> {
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

export function findRoundError(review: Review, roundId: string): FindRoundError | null {
  if (review.openRound.id === roundId) return null;

  const wasSent = review.sentRounds.some((round) => round.id === roundId);
  return wasSent ? 'round-already-sent' : 'round-not-found';
}
