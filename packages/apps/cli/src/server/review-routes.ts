import type { LoadedReview } from '@pairview/core';
import {
  exportQuery,
  openReviewBody,
  reviewParams,
  sendReviewBody,
  type ExportResponse,
  type LoadedReviewSummary,
} from '@pairview/shared';
import type { FastifyInstance } from 'fastify';
import type { ProjectRegistry } from '../project-registry.js';
import type { UseCases } from '../use-cases.js';
import { findRepoPath } from './find-repo-path.js';
import { parseRequest } from './parse-request.js';
import { unwrap } from './use-case-errors.js';

export function registerReviewRoutes(
  api: FastifyInstance,
  projects: ProjectRegistry,
  { openReview, refreshReview, sendReview, exportForAgent }: UseCases,
): void {
  api.post('/reviews', async (request) => {
    const { repoId, baseRef, headRef } = parseRequest(openReviewBody, request.body);
    const repoPath = await findRepoPath(projects, repoId);
    const result = await openReview({ repoPath, baseRef, headRef });
    const loadedReview = unwrap(result);

    return summarize(loadedReview);
  });

  api.post('/reviews/:reviewId/refresh', async (request) => {
    const { reviewId } = parseRequest(reviewParams, request.params);
    const result = await refreshReview(reviewId);
    const loadedReview = unwrap(result);

    return summarize(loadedReview);
  });

  api.post('/reviews/:reviewId/send', async (request) => {
    const { reviewId } = parseRequest(reviewParams, request.params);
    const body = parseRequest(sendReviewBody, request.body);
    const result = await sendReview({ ...body, reviewId });

    return unwrap(result);
  });

  api.get('/reviews/:reviewId/export', async (request): Promise<ExportResponse> => {
    const { reviewId } = parseRequest(reviewParams, request.params);
    const query = parseRequest(exportQuery, request.query);
    const result = await exportForAgent({ ...query, reviewId });
    const markdown = unwrap(result);

    return { markdown };
  });
}

function summarize({ review, snapshot }: LoadedReview): LoadedReviewSummary {
  const { id, takenAt } = snapshot;

  return { review, snapshot: { id, takenAt } };
}
