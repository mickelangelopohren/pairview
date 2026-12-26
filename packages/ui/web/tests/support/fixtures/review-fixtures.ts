import type { FileDiffResponse, ReviewResponse } from '@pairview/shared';
import type { FileComment, LineFileComment } from '../../../src/file/file-source.js';
import type { ChangedFile } from '../../../src/review/review-session.js';

const DATE = '2026-01-01T00:00:00.000Z';

export function createReview(changes: Partial<ReviewResponse> = {}): ReviewResponse {
  return {
    id: 'review-1',
    repoPath: '/repo',
    baseRef: 'main',
    headRef: 'feature',
    createdAt: DATE,
    status: 'active',
    endedAt: null,
    approval: null,
    openRound: {
      status: 'open',
      id: 'round-1',
      number: 1,
      baseSnapshotId: null,
      startedAt: DATE,
      comments: [],
    },
    sentRounds: [],
    viewedFiles: [],
    ...changes,
  };
}

export function createEndedReview(changes: Partial<ReviewResponse> = {}): ReviewResponse {
  return createReview({ status: 'ended', endedAt: DATE, ...changes });
}

export function createApprovedReview(message = ''): ReviewResponse {
  return createEndedReview({ approval: { message } });
}

export function createSentReview(): ReviewResponse {
  const { openRound } = createReview();
  const sentRound = {
    ...openRound,
    status: 'sent',
    snapshotId: 'snapshot-1',
    sentAt: DATE,
  } as const;

  return createReview({
    openRound: { ...openRound, id: 'round-2', number: 2 },
    sentRounds: [sentRound],
  });
}

export function createFile(changes: Partial<ChangedFile> = {}): ChangedFile {
  return {
    path: 'a.ts',
    status: 'modified',
    contentHash: 'hash',
    viewed: false,
    commentCount: 0,
    addedLines: 1,
    removedLines: 1,
    ...changes,
  };
}

export function createComment(changes: Partial<LineFileComment> = {}): LineFileComment {
  return {
    id: 'comment-1',
    path: 'a.ts',
    side: 'new',
    line: 2,
    codeLines: ['two'],
    body: 'Why?',
    createdAt: DATE,
    updatedAt: DATE,
    roundNumber: 1,
    roundStatus: 'open',
    outdated: false,
    ...changes,
  };
}

export function createWholeFileComment(): FileComment {
  return {
    id: 'comment-whole',
    path: 'a.ts',
    wholeFile: true,
    body: 'Split this file',
    createdAt: DATE,
    updatedAt: DATE,
    roundNumber: 1,
    roundStatus: 'open',
    outdated: false,
  };
}

// Line 2 of 3 was replaced, and the file has a fourth line that the diff does not show.
export function createDiff(changes: Partial<FileDiffResponse> = {}): FileDiffResponse {
  return {
    path: 'a.ts',
    status: 'modified',
    binary: false,
    encodingChanged: false,
    onlyEncodingChanged: false,
    hunks: [
      {
        lines: [
          { kind: 'context', oldLine: 1, newLine: 1, text: 'one' },
          { kind: 'removed', oldLine: 2, text: 'old two' },
          { kind: 'added', newLine: 2, text: 'two' },
          { kind: 'context', oldLine: 3, newLine: 3, text: 'three' },
        ],
      },
    ],
    oldLines: ['one', 'old two', 'three', 'four'],
    newLines: ['one', 'two', 'three', 'four'],
    comments: [],
    ...changes,
  };
}
