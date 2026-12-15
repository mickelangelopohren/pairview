import type { Result } from '../domain/result.js';
import { approveReview, type EndReviewError, type Review } from '../domain/review.js';
import type { Clock } from '../ports/clock.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface ApproveReviewDependencies {
  readonly reviews: ReviewRepository;
  readonly clock: Clock;
}

export interface ApproveReviewRequest {
  readonly reviewId: string;
  readonly message: string;
  readonly allowUnsentComments: boolean;
}

export type ApproveReview = (
  request: ApproveReviewRequest,
) => Promise<Result<Review, ReviewNotFound | EndReviewError>>;

// Unlike endReview, it leaves the listening on: the agent session still has to hear of the approval.
export function createApproveReview({ reviews, clock }: ApproveReviewDependencies): ApproveReview {
  return ({ reviewId, message, allowUnsentComments }) => {
    const approval = { message, allowUnsentComments, endedAt: clock.now() };

    return reviews.update(reviewId, (review) => approveReview(review, approval));
  };
}
