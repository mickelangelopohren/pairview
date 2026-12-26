import type { CommentPlace } from '../domain/comment.js';
import type { Result } from '../domain/result.js';
import { addComment, type AddCommentError } from '../domain/review-comments.js';
import type { Review } from '../domain/review.js';
import type { Clock } from '../ports/clock.js';
import type { IdGenerator } from '../ports/id-generator.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface AddCommentDependencies {
  readonly reviews: ReviewRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

interface CommentDetails {
  readonly reviewId: string;
  readonly roundId: string;
  readonly body: string;
}

export type AddCommentRequest = CommentPlace & CommentDetails;

export type AddComment = (
  request: AddCommentRequest,
) => Promise<Result<Review, ReviewNotFound | AddCommentError>>;

export function createAddComment({ reviews, clock, ids }: AddCommentDependencies): AddComment {
  return ({ reviewId, ...comment }) => {
    const newComment = { ...comment, id: ids.generate(), createdAt: clock.now() };

    return reviews.update(reviewId, (review) => addComment(review, newComment));
  };
}
