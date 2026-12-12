import type { Listener, NotListening } from '../domain/listening.js';
import { fail, type Result } from '../domain/result.js';
import type { EndReviewError, Review } from '../domain/review.js';
import type { ReviewNotFound } from '../ports/review-repository.js';
import { createEndReview, type EndReviewDependencies } from './end-review.js';

export interface EndListenedReviewRequest {
  readonly listener: Listener;
  readonly allowUnsentComments: boolean;
}

export type EndListenedReview = (
  request: EndListenedReviewRequest,
) => Promise<Result<Review, NotListening | ReviewNotFound | EndReviewError>>;

// An agent ends the review its session listens to, so it never has to know the review's id.
export function createEndListenedReview(dependencies: EndReviewDependencies): EndListenedReview {
  const endReview = createEndReview(dependencies);

  return async ({ listener, allowUnsentComments }) => {
    const listening = await dependencies.listenings.findActive(listener);

    if (listening === null) return fail('not-listening');

    return endReview({ reviewId: listening.reviewId, allowUnsentComments });
  };
}
