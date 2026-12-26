import { isOutdated, type Comment, type DiffSide } from './comment.js';
import type { Review } from './review.js';
import type { Round } from './round.js';

interface CommentState {
  readonly roundNumber: number;
  readonly roundStatus: Round['status'];
  readonly outdated: boolean;
}

export type FileComment = Comment & CommentState;

export type LinesBySide = Readonly<Record<DiffSide, readonly string[]>>;

export function listFileComments(
  review: Review,
  path: string,
  linesBySide: LinesBySide,
): readonly FileComment[] {
  const rounds = [...review.sentRounds, review.openRound];

  return rounds.flatMap((round) => listRoundComments(round, path, linesBySide));
}

// The files the user is still waiting on: those with comments not sent yet, or sent in the last
// round, where the agent may have changed nothing.
export function listCommentedPaths(review: Review): ReadonlySet<string> {
  const lastComments = review.sentRounds.at(-1)?.comments ?? [];
  const comments = [...lastComments, ...review.openRound.comments];

  return new Set(comments.map(({ path }) => path));
}

export function countFileComments(review: Review, path: string): number {
  const rounds = [...review.sentRounds, review.openRound];
  const comments = rounds.flatMap((round) => round.comments);
  const fileComments = comments.filter((comment) => comment.path === path);

  return fileComments.length;
}

function listRoundComments(
  round: Round,
  path: string,
  linesBySide: LinesBySide,
): readonly FileComment[] {
  const comments = round.comments.filter((comment) => comment.path === path);

  return comments.map((comment) => describeComment(comment, round, linesBySide));
}

function describeComment(comment: Comment, round: Round, linesBySide: LinesBySide): FileComment {
  // A comment on the whole file is about no line that could change.
  const outdated = !comment.wholeFile && isOutdated(comment, linesBySide[comment.side]);

  return { ...comment, roundNumber: round.number, roundStatus: round.status, outdated };
}
