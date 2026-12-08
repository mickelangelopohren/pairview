import type { Result } from '../domain/result.js';
import {
  editComment,
  type CommentBodyError,
  type FindCommentError,
} from '../domain/review-comments.js';
import type { Review } from '../domain/review.js';
import type { Clock } from '../ports/clock.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface EditCommentDependencies {
  readonly reviews: ReviewRepository;
  readonly clock: Clock;
}

export interface EditCommentRequest {
  readonly reviewId: string;
  readonly commentId: string;
  readonly body: string;
}

export type EditComment = (
  request: EditCommentRequest,
) => Promise<Result<Review, ReviewNotFound | FindCommentError | CommentBodyError>>;

export function createEditComment({ reviews, clock }: EditCommentDependencies): EditComment {
  return ({ reviewId, commentId, body }) =>
    reviews.update(reviewId, (review) =>
      editComment(review, { commentId, body, editedAt: clock.now() }),
    );
}
