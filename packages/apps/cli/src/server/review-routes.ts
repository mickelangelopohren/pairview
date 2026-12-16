import type { LoadedReview } from '@pairview/core';
import {
  approveReviewBody,
  endReviewBody,
  exportQuery,
  openReviewBody,
  reviewParams,
  sendReviewBody,
  type ExportResponse,
  type LoadedReviewSummary,
  type ReviewTargetResponse,
} from '@pairview/shared';
import type { OpenedReviews } from '../page/opened-reviews.js';
import type { ProjectRegistry } from '../project-registry.js';
import type { UseCases } from '../use-cases.js';
import { findRepoPath } from './find-repo-path.js';
import type { Api } from './api.js';
import { unwrap } from './use-case-errors.js';

export function registerReviewRoutes(
  api: Api,
  projects: ProjectRegistry,
  openedReviews: OpenedReviews,
  useCases: UseCases,
): void {
  const { openReview, refreshReview, findReview } = useCases;
  const { sendReview, endReview, approveReview, exportForAgent } = useCases;

  api.post('/reviews', { schema: { body: openReviewBody } }, async (request) => {
    const { repoId, baseRef, headRef } = request.body;
    const repoPath = await findRepoPath(projects, repoId);
    const result = await openReview({ repoPath, baseRef, headRef });
    const loadedReview = unwrap(result);

    openedReviews.add(loadedReview.review.id);

    return summarize(loadedReview);
  });

  // A link to a review (from an agent's start_review) opens it by id, also outside the root.
  api.get(
    '/reviews/:reviewId/target',
    { schema: { params: reviewParams } },
    async (request): Promise<ReviewTargetResponse> => {
      const { reviewId } = request.params;
      const result = await findReview(reviewId);
      const { repoPath, baseRef, headRef } = unwrap(result);
      const { repoId, name } = projects.rememberReviewed(repoPath);

      openedReviews.add(reviewId);

      return { repoId, projectName: name, baseRef, headRef };
    },
  );

  api.post('/reviews/:reviewId/refresh', { schema: { params: reviewParams } }, async (request) => {
    const { reviewId } = request.params;
    const result = await refreshReview(reviewId);
    const loadedReview = unwrap(result);

    return summarize(loadedReview);
  });

  api.post(
    '/reviews/:reviewId/send',
    { schema: { params: reviewParams, body: sendReviewBody } },
    async (request) => {
      const { reviewId } = request.params;
      const result = await sendReview({ ...request.body, reviewId });

      return unwrap(result);
    },
  );

  api.post(
    '/reviews/:reviewId/end',
    { schema: { params: reviewParams, body: endReviewBody } },
    async (request) => {
      const { reviewId } = request.params;
      const result = await endReview({ ...request.body, reviewId });

      return unwrap(result);
    },
  );

  api.post(
    '/reviews/:reviewId/approve',
    { schema: { params: reviewParams, body: approveReviewBody } },
    async (request) => {
      const { reviewId } = request.params;
      const result = await approveReview({ ...request.body, reviewId });

      return unwrap(result);
    },
  );

  api.get(
    '/reviews/:reviewId/export',
    { schema: { params: reviewParams, querystring: exportQuery } },
    async (request): Promise<ExportResponse> => {
      const { reviewId } = request.params;
      const result = await exportForAgent({ ...request.query, reviewId });
      const markdown = unwrap(result);

      return { markdown };
    },
  );
}

function summarize({ review, snapshot }: LoadedReview): LoadedReviewSummary {
  const { id, takenAt } = snapshot;

  return { review, snapshot: { id, takenAt } };
}
