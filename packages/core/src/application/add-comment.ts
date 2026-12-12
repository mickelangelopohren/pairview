import type { LineRange } from '../domain/comment.js';
import type { Result } from '../domain/result.js';
import { addComment, type CommentBodyError } from '../domain/review-comments.js';
import type { FindRoundError, Review, ReviewEnded } from '../domain/review.js';
import type { Clock } from '../ports/clock.js';
import type { IdGenerator } from '../ports/id-generator.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface AddCommentDependencies {
  readonly reviews: ReviewRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

export interface AddCommentRequest extends LineRange {
  readonly reviewId: string;
  readonly roundId: string;
  readonly body: string;
}

export type AddComment = (
  request: AddCommentRequest,
) => Promise<Result<Review, ReviewNotFound | ReviewEnded | FindRoundError | CommentBodyError>>;

export function createAddComment({ reviews, clock, ids }: AddCommentDependencies): AddComment {
  return ({ reviewId, ...comment }) => {
    const newComment = { ...comment, id: ids.generate(), createdAt: clock.now() };

    return reviews.update(reviewId, (review) => addComment(review, newComment));
  };
}
