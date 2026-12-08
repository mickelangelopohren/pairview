import {
  changedFilesQuery,
  fileContentQuery,
  fileDiffQuery,
  reviewParams,
  setViewedBody,
} from '@pairview/shared';
import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../use-cases.js';
import { parseRequest } from './parse-request.js';
import { unwrap } from './use-case-errors.js';

export function registerFileRoutes(
  api: FastifyInstance,
  { getChangedFiles, getFileDiff, getFileContent, setViewed }: UseCases,
): void {
  api.get('/reviews/:reviewId/files', async (request) => {
    const { reviewId } = parseRequest(reviewParams, request.params);
    const query = parseRequest(changedFilesQuery, request.query);
    const result = await getChangedFiles({ ...query, reviewId });

    return unwrap(result);
  });

  api.get('/reviews/:reviewId/files/diff', async (request) => {
    const { reviewId } = parseRequest(reviewParams, request.params);
    const query = parseRequest(fileDiffQuery, request.query);
    const result = await getFileDiff({ ...query, reviewId });

    return unwrap(result);
  });

  api.get('/reviews/:reviewId/files/content', async (request) => {
    const { reviewId } = parseRequest(reviewParams, request.params);
    const query = parseRequest(fileContentQuery, request.query);
    const result = await getFileContent({ ...query, reviewId });

    return unwrap(result);
  });

  api.put('/reviews/:reviewId/files/viewed', async (request) => {
    const { reviewId } = parseRequest(reviewParams, request.params);
    const body = parseRequest(setViewedBody, request.body);
    const result = await setViewed({ ...body, reviewId });

    return unwrap(result);
  });
}
