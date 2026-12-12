import type { Result } from '../domain/result.js';
import { deleteComment, type DeleteCommentError } from '../domain/review-comments.js';
import type { Review } from '../domain/review.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface DeleteCommentDependencies {
  readonly reviews: ReviewRepository;
}

export interface DeleteCommentRequest {
  readonly reviewId: string;
  readonly commentId: string;
}

export type DeleteComment = (
  request: DeleteCommentRequest,
) => Promise<Result<Review, ReviewNotFound | DeleteCommentError>>;

export function createDeleteComment({ reviews }: DeleteCommentDependencies): DeleteComment {
  return ({ reviewId, commentId }) => {
    return reviews.update(reviewId, (review) => deleteComment(review, commentId));
  };
}
