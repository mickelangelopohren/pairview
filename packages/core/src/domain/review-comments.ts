import { isBlank, type Comment, type LineRef } from './comment.js';
import { fail, succeed, type Result } from './result.js';
import type { Review } from './review.js';

export interface AddCommentInput extends LineRef {
  readonly id: string;
  readonly roundId: string;
  readonly codeLine: string;
  readonly body: string;
  readonly createdAt: Date;
}

export interface EditCommentInput {
  readonly commentId: string;
  readonly body: string;
  readonly editedAt: Date;
}

export type FindRoundError = 'round-already-sent' | 'round-not-found';
export type FindCommentError = 'round-already-sent' | 'comment-not-found';
export type CommentBodyError = 'blank-comment';

export function addComment(
  review: Review,
  input: AddCommentInput,
): Result<Review, FindRoundError | CommentBodyError> {
  const roundError = findRoundError(review, input.roundId);
  if (roundError !== null) return fail(roundError);
  if (isBlank(input.body)) return fail('blank-comment');

  const comment: Comment = {
    id: input.id,
    path: input.path,
    side: input.side,
    line: input.line,
    codeLine: input.codeLine,
    body: input.body,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };

  return succeed(withOpenComments(review, [...review.openRound.comments, comment]));
}

export function editComment(
  review: Review,
  input: EditCommentInput,
): Result<Review, FindCommentError | CommentBodyError> {
  const commentError = findCommentError(review, input.commentId);
  if (commentError !== null) return fail(commentError);
  if (isBlank(input.body)) return fail('blank-comment');

  const comments = review.openRound.comments.map((comment) =>
    comment.id === input.commentId
      ? { ...comment, body: input.body, updatedAt: input.editedAt }
      : comment,
  );

  return succeed(withOpenComments(review, comments));
}

export function deleteComment(review: Review, commentId: string): Result<Review, FindCommentError> {
  const commentError = findCommentError(review, commentId);
  if (commentError !== null) return fail(commentError);

  const comments = review.openRound.comments.filter((comment) => comment.id !== commentId);

  return succeed(withOpenComments(review, comments));
}

function findRoundError(review: Review, roundId: string): FindRoundError | null {
  if (review.openRound.id === roundId) return null;

  const wasSent = review.sentRounds.some((round) => round.id === roundId);
  return wasSent ? 'round-already-sent' : 'round-not-found';
}

function findCommentError(review: Review, commentId: string): FindCommentError | null {
  if (hasComment(review.openRound.comments, commentId)) return null;

  const wasSent = review.sentRounds.some((round) => hasComment(round.comments, commentId));
  return wasSent ? 'round-already-sent' : 'comment-not-found';
}

function hasComment(comments: readonly Comment[], commentId: string): boolean {
  return comments.some((comment) => comment.id === commentId);
}

function withOpenComments(review: Review, comments: readonly Comment[]): Review {
  return { ...review, openRound: { ...review.openRound, comments } };
}
