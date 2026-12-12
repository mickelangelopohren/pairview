import type { ContentHash } from '../domain/file-state.js';
import { succeed, type Result } from '../domain/result.js';
import { changeActiveReview, type ReadOnlyReview, type Review } from '../domain/review.js';
import { markViewed, unmarkViewed } from '../domain/viewed-files.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface SetViewedDependencies {
  readonly reviews: ReviewRepository;
}

interface FileToUpdate {
  readonly reviewId: string;
  readonly path: string;
}

export type SetViewedRequest =
  | (FileToUpdate & { readonly viewed: true; readonly contentHash: ContentHash })
  | (FileToUpdate & { readonly viewed: false });

export type SetViewed = (
  request: SetViewedRequest,
) => Promise<Result<Review, ReviewNotFound | ReadOnlyReview>>;

export function createSetViewed({ reviews }: SetViewedDependencies): SetViewed {
  return (request) => {
    const changeViewed = (review: Review) => applyViewed(review, request);

    return reviews.update(request.reviewId, changeViewed);
  };
}

function applyViewed(review: Review, request: SetViewedRequest): Result<Review, ReadOnlyReview> {
  return changeActiveReview(review, (activeReview) => changeViewedMark(activeReview, request));
}

function changeViewedMark(review: Review, request: SetViewedRequest): Result<Review, never> {
  if (!request.viewed) {
    const unmarkedReview = unmarkViewed(review, request.path);
    return succeed(unmarkedReview);
  }

  const markedReview = markViewed(review, request.path, request.contentHash);
  return succeed(markedReview);
}
