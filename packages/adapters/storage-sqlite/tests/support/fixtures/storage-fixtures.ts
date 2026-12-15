import type { Comment, Listening, Review, ReviewTarget, Snapshot } from '@pairview/core';

const STARTED_AT = new Date('2026-01-01T10:00:00.123Z');
const SENT_AT = new Date('2026-01-01T10:15:00Z');
const ENDED_AT = new Date('2026-01-01T10:20:00Z');

export const TARGET: ReviewTarget = {
  repoPath: '/projects/shop',
  baseRef: 'origin/develop',
  headRef: 'feature/cart',
};

export function aReview(overrides: Partial<Review> = {}): Review {
  return {
    id: 'review-1',
    ...TARGET,
    createdAt: STARTED_AT,
    status: 'active',
    endedAt: null,
    approval: null,
    openRound: {
      status: 'open',
      id: 'round-1',
      number: 1,
      baseSnapshotId: null,
      startedAt: STARTED_AT,
      comments: [],
    },
    sentRounds: [],
    viewedFiles: [],
    ...overrides,
  };
}

export function aComment(id: string): Comment {
  return {
    id,
    path: 'src/ação.ts',
    side: 'new',
    line: 12,
    codeLines: ["const name = 'O''Hara';"],
    body: '2026-01-01T10:00:00Z 🎉\n"quoted"',
    createdAt: STARTED_AT,
    updatedAt: SENT_AT,
  };
}

export function aSentReview(): Review {
  const review = aReview();

  return aReview({
    openRound: { ...review.openRound, id: 'round-2', number: 2, baseSnapshotId: 'snapshot-1' },
    sentRounds: [
      {
        ...review.openRound,
        status: 'sent',
        snapshotId: 'snapshot-1',
        sentAt: SENT_AT,
        comments: [aComment('comment-1')],
      },
    ],
    viewedFiles: [
      { path: 'a.ts', viewedContentHash: 'hash-1' },
      { path: 'deleted.ts', viewedContentHash: null },
    ],
  });
}

export function anEndedReview(overrides: Partial<Review> = {}): Review {
  return aReview({ status: 'ended', endedAt: ENDED_AT, ...overrides });
}

export function aSnapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    id: 'snapshot-1',
    reviewId: 'review-1',
    baseCommit: 'base-commit',
    takenAt: STARTED_AT,
    files: [{ path: 'a.ts', version: { contentHash: 'hash-1', text: 'one' } }],
    ...overrides,
  };
}

export function aListening(overrides: Partial<Listening> = {}): Listening {
  return {
    reviewId: 'review-1',
    sessionId: 'session-1',
    agentPid: null,
    startedAt: new Date('2026-01-01T10:30:00.000Z'),
    stoppedAt: null,
    deliveredRoundIds: [],
    ...overrides,
  };
}
