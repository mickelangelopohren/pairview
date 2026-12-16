import type {
  AddCommentBody,
  ChangedFilesResponse,
  FileDiffResponse,
  LoadedReviewResponse,
  ReviewResponse,
  SettingsResponse,
} from '@pairview/shared';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { createDiff, createReview } from '../fixtures/review-fixtures.js';
import { ASKS_ALWAYS, createFakeClient } from './fake-review-client.js';

type RoundComment = ReviewResponse['openRound']['comments'][number];
type SentRound = ReviewResponse['sentRounds'][number];

export interface FakeFile {
  readonly path: string;
  readonly status?: ChangedFilesResponse[number]['status'];
  // The file's lines, which are removed when it is deleted and added otherwise.
  readonly lines: readonly string[];
}

export interface FakeBackend {
  readonly client: ReviewClient;
  readonly getReview: () => ReviewResponse;
  readonly getSettings: () => SettingsResponse;
}

const DATE = '2026-01-01T00:00:00.000Z';

// Holds one review in memory, as the server would, so that whole reviews can be tested.
export function createFakeBackend(files: readonly FakeFile[]): FakeBackend {
  let review = createReview();
  let settings: SettingsResponse = ASKS_ALWAYS;
  let snapshotCount = 1;
  let commentCount = 0;

  function load(): Promise<LoadedReviewResponse> {
    const snapshot = { id: `snapshot-${String(snapshotCount)}`, takenAt: DATE };

    return Promise.resolve({ review, snapshot });
  }

  function answer(): Promise<ReviewResponse> {
    return Promise.resolve(review);
  }

  function listComments(): readonly (readonly [RoundComment, SentRound | null])[] {
    const sent = review.sentRounds.flatMap((round) =>
      round.comments.map((comment) => [comment, round] as const),
    );
    const open = review.openRound.comments.map((comment) => [comment, null] as const);

    return [...sent, ...open];
  }

  function changeOpenComments(change: (comments: readonly RoundComment[]) => RoundComment[]): void {
    const comments = change(review.openRound.comments);
    review = { ...review, openRound: { ...review.openRound, comments } };
  }

  function describeDiff(file: FakeFile): FileDiffResponse {
    const isDeleted = file.status === 'deleted';
    const lines = file.lines.map((text, index) =>
      isDeleted
        ? { kind: 'removed' as const, oldLine: index + 1, text }
        : { kind: 'added' as const, newLine: index + 1, text },
    );
    const comments = listComments()
      .filter(([comment]) => comment.path === file.path)
      .map(([comment, round]) => ({
        ...comment,
        roundNumber: round?.number ?? review.openRound.number,
        roundStatus: round === null ? ('open' as const) : ('sent' as const),
        outdated: false,
      }));

    return createDiff({
      path: file.path,
      status: file.status ?? 'added',
      hunks: [{ lines }],
      oldLines: isDeleted ? file.lines : [],
      newLines: isDeleted ? [] : file.lines,
      comments,
    });
  }

  function findFile(path: string): FakeFile {
    const file = files.find((candidate) => candidate.path === path);

    if (file === undefined) throw new Error(`There is no file ${path}`);

    return file;
  }

  function addComment(_: string, body: AddCommentBody): Promise<ReviewResponse> {
    commentCount++;
    const { path, side, line, codeLines } = body;
    const id = `comment-${String(commentCount)}`;
    const added = {
      id,
      path,
      side,
      line,
      codeLines,
      body: body.body,
      createdAt: DATE,
      updatedAt: DATE,
    };
    changeOpenComments((comments) => [...comments, added]);

    return answer();
  }

  const client = createFakeClient({
    openReview: load,
    refreshReview: load,
    getChangedFiles: () => {
      const changed = files.map((file) => ({
        path: file.path,
        status: file.status ?? 'added',
        contentHash: `hash-${file.path}`,
        viewed: review.viewedFiles.some((viewed) => viewed.path === file.path),
        commentCount: listComments().filter(([comment]) => comment.path === file.path).length,
        addedLines: file.status === 'deleted' ? 0 : file.lines.length,
        removedLines: file.status === 'deleted' ? file.lines.length : 0,
      }));

      return Promise.resolve(changed);
    },
    getFileDiff: (_, { path }) => Promise.resolve(describeDiff(findFile(path))),
    setViewed: (_, body) => {
      const others = review.viewedFiles.filter((viewed) => viewed.path !== body.path);
      const viewedFiles = body.viewed
        ? [...others, { path: body.path, viewedContentHash: body.contentHash }]
        : others;
      review = { ...review, viewedFiles };

      return answer();
    },
    addComment,
    editComment: (_, commentId, body) => {
      changeOpenComments((comments) =>
        comments.map((comment) => (comment.id === commentId ? { ...comment, body } : comment)),
      );

      return answer();
    },
    deleteComment: (_, commentId) => {
      changeOpenComments((comments) => comments.filter((comment) => comment.id !== commentId));

      return answer();
    },
    sendReview: (_, { snapshotId }) => {
      const { openRound } = review;
      const sentRound = { ...openRound, status: 'sent' as const, snapshotId, sentAt: DATE };
      const nextNumber = openRound.number + 1;
      const nextRound = {
        ...openRound,
        id: `round-${String(nextNumber)}`,
        number: nextNumber,
        baseSnapshotId: snapshotId,
        comments: [],
      };
      review = { ...review, openRound: nextRound, sentRounds: [...review.sentRounds, sentRound] };
      snapshotCount++;

      return answer();
    },
    endReview: () => {
      review = { ...review, status: 'ended', endedAt: DATE };

      return answer();
    },
    approveReview: (_, { message }) => {
      review = { ...review, status: 'ended', endedAt: DATE, approval: { message } };

      return answer();
    },
    getSettings: () => Promise.resolve(settings),
    changeSettings: (changes) => {
      settings = { ...settings, ...changes };

      return Promise.resolve(settings);
    },
    exportForAgent: () => {
      const lastRound = review.sentRounds.at(-1);
      const bodies = lastRound?.comments.map((comment) => `- ${comment.path}: ${comment.body}`);

      return Promise.resolve(
        [`# Round ${String(lastRound?.number)}`, ...(bodies ?? [])].join('\n'),
      );
    },
  });

  return { client, getReview: () => review, getSettings: () => settings };
}
