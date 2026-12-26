import {
  changedFilesQuery,
  fileBytesQuery,
  fileContentQuery,
  fileDiffQuery,
  reviewParams,
  setViewedBody,
  type FileBytesResponse,
} from '@pairview/shared';
import type { UseCases } from '../use-cases.js';
import type { Api } from './api.js';
import { unwrap } from './use-case-errors.js';

export function registerFileRoutes(
  api: Api,
  { getChangedFiles, getFileDiff, getFileBytes, getFileContent, setViewed }: UseCases,
): void {
  api.get(
    '/reviews/:reviewId/files',
    { schema: { params: reviewParams, querystring: changedFilesQuery } },
    async (request) => {
      const { reviewId } = request.params;
      const result = await getChangedFiles({ ...request.query, reviewId });

      return unwrap(result);
    },
  );

  api.get(
    '/reviews/:reviewId/files/diff',
    { schema: { params: reviewParams, querystring: fileDiffQuery } },
    async (request) => {
      const { reviewId } = request.params;
      const result = await getFileDiff({ ...request.query, reviewId });

      return unwrap(result);
    },
  );

  api.get(
    '/reviews/:reviewId/files/bytes',
    { schema: { params: reviewParams, querystring: fileBytesQuery } },
    async (request): Promise<FileBytesResponse> => {
      const { reviewId } = request.params;
      const result = await getFileBytes({ ...request.query, reviewId });
      const { oldBytes, newBytes } = unwrap(result);

      return { oldBytes: encodeBytes(oldBytes), newBytes: encodeBytes(newBytes) };
    },
  );

  api.get(
    '/reviews/:reviewId/files/content',
    { schema: { params: reviewParams, querystring: fileContentQuery } },
    async (request) => {
      const { reviewId } = request.params;
      const result = await getFileContent({ ...request.query, reviewId });

      return unwrap(result);
    },
  );

  api.put(
    '/reviews/:reviewId/files/viewed',
    { schema: { params: reviewParams, body: setViewedBody } },
    async (request) => {
      const { reviewId } = request.params;
      const result = await setViewed({ ...request.body, reviewId });

      return unwrap(result);
    },
  );
}

function encodeBytes(bytes: Uint8Array | null): string | null {
  return bytes === null ? null : Buffer.from(bytes).toString('base64');
}
