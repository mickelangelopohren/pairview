import type { FileDiffResponse, ReviewResponse } from '@pairview/shared';
import type { Comparison } from '../review/review-session.js';

export type CodeMode = 'diff' | 'file';
export type FileMode = CodeMode | 'preview';
export type FileComment = FileDiffResponse['comments'][number];
export type LineFileComment = Exclude<FileComment, { readonly wholeFile: true }>;

// Where a file's diff comes from. A new one means the file must be loaded again.
export interface FileSource {
  readonly reviewId: string;
  readonly snapshotId: string;
  readonly comparison: Comparison;
}

// Changes whenever a comment of the file does.
export function getCommentsKey(review: ReviewResponse, path: string): string {
  const rounds = [...review.sentRounds, review.openRound];
  const comments = rounds.flatMap((round) => round.comments);
  const fileComments = comments.filter((comment) => comment.path === path);

  return fileComments.map(({ id, updatedAt }) => `${id}@${updatedAt}`).join(' ');
}

export function countComments(commentsKey: string): number {
  return commentsKey === '' ? 0 : commentsKey.split(' ').length;
}
