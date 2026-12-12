import type { Result } from '../domain/result.js';
import {
  editComment,
  type CommentBodyError,
  type FindCommentError,
} from '../domain/review-comments.js';
import type { Review, ReviewEnded } from '../domain/review.js';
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
) => Promise<Result<Review, ReviewNotFound | ReviewEnded | FindCommentError | CommentBodyError>>;

export function createEditComment({ reviews, clock }: EditCommentDependencies): EditComment {
  return ({ reviewId, commentId, body }) => {
    const edit = { commentId, body, editedAt: clock.now() };

    return reviews.update(reviewId, (review) => editComment(review, edit));
  };
}
