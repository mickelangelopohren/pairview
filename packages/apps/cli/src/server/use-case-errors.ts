import type {
  CommentBodyError,
  CompareError,
  FindCommentError,
  FindLoadedReviewError,
  FindRoundError,
  FindSentRoundError,
  Result,
  ReadOnlyReview,
  RootNotFound,
  UnsentComments,
} from '@pairview/core';
import { ApiError } from './api-error.js';
import { HTTP_STATUS } from './http-status.js';

export type UseCaseError =
  | CommentBodyError
  | CompareError
  | FindCommentError
  | FindLoadedReviewError
  | FindRoundError
  | FindSentRoundError
  | ReadOnlyReview
  | RootNotFound
  | UnsentComments
  | 'file-not-found';

interface ErrorDescription {
  readonly status: number;
  readonly message: string;
}

const { BAD_REQUEST, NOT_FOUND, CONFLICT } = HTTP_STATUS;

const DESCRIPTIONS: Readonly<Record<UseCaseError, ErrorDescription>> = Object.freeze({
  'base-ref-not-found': { status: NOT_FOUND, message: 'The base branch does not exist.' },
  'blank-comment': { status: BAD_REQUEST, message: 'A comment cannot be blank.' },
  'comment-not-found': { status: NOT_FOUND, message: 'The comment does not exist.' },
  'file-not-found': { status: NOT_FOUND, message: 'The file does not exist.' },
  'head-ref-not-found': { status: NOT_FOUND, message: 'The head branch does not exist.' },
  'no-common-ancestor': { status: BAD_REQUEST, message: 'The branches have no commit in common.' },
  'no-sent-round': { status: NOT_FOUND, message: 'No round was sent yet.' },
  'repo-not-found': { status: NOT_FOUND, message: 'The project is not a git repository.' },
  'review-ended': {
    status: CONFLICT,
    message: 'The review has ended, so it can no longer change.',
  },
  'review-not-found': { status: NOT_FOUND, message: 'The review does not exist.' },
  'root-not-found': { status: NOT_FOUND, message: 'The projects folder cannot be read.' },
  'round-already-sent': { status: CONFLICT, message: 'The round was already sent.' },
  'round-not-found': { status: NOT_FOUND, message: 'The round does not exist.' },
  'round-not-sent': { status: CONFLICT, message: 'The round was not sent yet.' },
  'snapshot-not-found': {
    status: NOT_FOUND,
    message: 'The loaded files are no longer available. Refresh the review.',
  },
  'unsent-comments': {
    status: CONFLICT,
    message: 'The review has comments that were never sent. Confirm to end it anyway.',
  },
});

export function unwrap<Value>(result: Result<Value, UseCaseError>): Value {
  if (result.ok) return result.value;

  const { status, message } = DESCRIPTIONS[result.error];

  throw new ApiError(status, { code: result.error, message });
}
