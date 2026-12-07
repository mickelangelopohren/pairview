import type { FileState } from './file-state.js';
import type { OpenRound, SentRound } from './round.js';

export interface Review {
  readonly id: string;
  readonly repoPath: string;
  readonly baseRef: string;
  readonly headRef: string;
  readonly createdAt: Date;
  readonly openRound: OpenRound;
  readonly sentRounds: readonly SentRound[];
  readonly viewedFiles: readonly FileState[];
}

export interface StartReviewInput {
  readonly id: string;
  readonly repoPath: string;
  readonly baseRef: string;
  readonly headRef: string;
  readonly firstRoundId: string;
  readonly startedAt: Date;
}

export interface SendReviewInput {
  readonly snapshotId: string;
  readonly nextRoundId: string;
  readonly sentAt: Date;
}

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

export function sendReview(review: Review, input: SendReviewInput): Review {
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

  return { ...review, openRound: nextRound, sentRounds: [...review.sentRounds, sentRound] };
}
