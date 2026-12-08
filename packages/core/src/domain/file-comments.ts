import { isOutdated, type Comment, type DiffSide } from './comment.js';
import type { Review } from './review.js';
import type { Round } from './round.js';

export interface FileComment extends Comment {
  readonly roundNumber: number;
  readonly roundStatus: Round['status'];
  readonly outdated: boolean;
}

export type LinesBySide = Readonly<Record<DiffSide, readonly string[]>>;

export function listFileComments(
  review: Review,
  path: string,
  linesBySide: LinesBySide,
): readonly FileComment[] {
  const rounds = [...review.sentRounds, review.openRound];

  return rounds.flatMap((round) => listRoundComments(round, path, linesBySide));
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
  const currentCodeLine = linesBySide[comment.side][comment.line - 1];
  const outdated = isOutdated(comment, currentCodeLine);

  return { ...comment, roundNumber: round.number, roundStatus: round.status, outdated };
}
