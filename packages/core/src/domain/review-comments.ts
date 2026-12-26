import { isBlank, type Comment, type CommentPlace } from './comment.js';
import { fail, succeed, type Result } from './result.js';
import {
  changeActiveReview,
  findRoundError,
  type FindRoundError,
  type Review,
  type ReadOnlyReview,
} from './review.js';

interface NewCommentText {
  readonly id: string;
  readonly roundId: string;
  readonly body: string;
  readonly createdAt: Date;
}

export type AddCommentInput = CommentPlace & NewCommentText;

export interface EditCommentInput {
  readonly commentId: string;
  readonly body: string;
  readonly editedAt: Date;
}

export type FindCommentError = 'round-already-sent' | 'comment-not-found';
export type CommentBodyError = 'blank-comment';
export type AddCommentError = ReadOnlyReview | FindRoundError | CommentBodyError;
export type EditCommentError = ReadOnlyReview | FindCommentError | CommentBodyError;
export type DeleteCommentError = ReadOnlyReview | FindCommentError;

export function addComment(
  review: Review,
  input: AddCommentInput,
): Result<Review, AddCommentError> {
  return changeActiveReview(review, (activeReview) => addToOpenRound(activeReview, input));
}

export function editComment(
  review: Review,
  input: EditCommentInput,
): Result<Review, EditCommentError> {
  return changeActiveReview(review, (activeReview) => editInOpenRound(activeReview, input));
}

export function deleteComment(
  review: Review,
  commentId: string,
): Result<Review, DeleteCommentError> {
  return changeActiveReview(review, (activeReview) => deleteFromOpenRound(activeReview, commentId));
}

function addToOpenRound(
  review: Review,
  input: AddCommentInput,
): Result<Review, FindRoundError | CommentBodyError> {
  const roundError = findRoundError(review, input.roundId);
  if (roundError !== null) return fail(roundError);
  if (isBlank(input.body)) return fail('blank-comment');

  const comment: Comment = {
    ...readPlace(input),
    id: input.id,
    body: input.body,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };

  const comments = [...review.openRound.comments, comment];

  return replaceOpenComments(review, comments);
}

function readPlace(input: CommentPlace): CommentPlace {
  if (input.wholeFile) return { path: input.path, wholeFile: true };

  const { path, side, line, codeLines } = input;

  return { path, side, line, codeLines };
}

function editInOpenRound(
  review: Review,
  input: EditCommentInput,
): Result<Review, FindCommentError | CommentBodyError> {
  const commentError = findCommentError(review, input.commentId);
  if (commentError !== null) return fail(commentError);
  if (isBlank(input.body)) return fail('blank-comment');

  const comments = review.openRound.comments.map((comment) => applyEdit(comment, input));

  return replaceOpenComments(review, comments);
}

function deleteFromOpenRound(review: Review, commentId: string): Result<Review, FindCommentError> {
  const commentError = findCommentError(review, commentId);
  if (commentError !== null) return fail(commentError);

  const comments = review.openRound.comments.filter((comment) => comment.id !== commentId);

  return replaceOpenComments(review, comments);
}

function findCommentError(review: Review, commentId: string): FindCommentError | null {
  if (hasComment(review.openRound.comments, commentId)) return null;

  const wasSent = review.sentRounds.some((round) => hasComment(round.comments, commentId));
  return wasSent ? 'round-already-sent' : 'comment-not-found';
}

function hasComment(comments: readonly Comment[], commentId: string): boolean {
  return comments.some((comment) => comment.id === commentId);
}

function applyEdit(comment: Comment, edit: EditCommentInput): Comment {
  if (comment.id !== edit.commentId) return comment;

  return { ...comment, body: edit.body, updatedAt: edit.editedAt };
}

function replaceOpenComments(review: Review, comments: readonly Comment[]): Result<Review, never> {
  const openRound = { ...review.openRound, comments };

  return succeed({ ...review, openRound });
}
