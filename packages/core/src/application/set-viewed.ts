import type { ContentHash } from '../domain/file-state.js';
import { succeed, type Result } from '../domain/result.js';
import type { Review } from '../domain/review.js';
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

export type SetViewed = (request: SetViewedRequest) => Promise<Result<Review, ReviewNotFound>>;

export function createSetViewed({ reviews }: SetViewedDependencies): SetViewed {
  return (request) =>
    reviews.update(request.reviewId, (review) =>
      succeed(
        request.viewed
          ? markViewed(review, request.path, request.contentHash)
          : unmarkViewed(review, request.path),
      ),
    );
}
