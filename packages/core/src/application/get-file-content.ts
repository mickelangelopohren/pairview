import { listFileComments, type FileComment } from '../domain/file-comments.js';
import { isBinary, splitLines } from '../domain/file-version.js';
import { fail, succeed, type Result } from '../domain/result.js';
import { compareFile, type CompareFilesDependencies } from './compare-files.js';
import {
  findLoadedReview,
  type FindLoadedReviewDependencies,
  type FindLoadedReviewError,
  type LoadedReviewIds,
} from './find-loaded-review.js';

export type GetFileContentDependencies = CompareFilesDependencies & FindLoadedReviewDependencies;

export interface GetFileContentRequest extends LoadedReviewIds {
  readonly path: string;
}

export interface FileContent {
  readonly path: string;
  readonly binary: boolean;
  readonly lines: readonly string[];
  readonly comments: readonly FileComment[];
}

export type GetFileContent = (
  request: GetFileContentRequest,
) => Promise<Result<FileContent, FindLoadedReviewError | 'file-not-found'>>;

export function createGetFileContent(dependencies: GetFileContentDependencies): GetFileContent {
  return async (request) => {
    const loadedReview = await findLoadedReview(dependencies, request);
    if (!loadedReview.ok) return loadedReview;

    const { path } = request;
    const { review } = loadedReview.value;
    const { oldVersion, newVersion } = await compareFile(
      dependencies,
      loadedReview.value,
      'full',
      path,
    );
    if (newVersion === null) return fail('file-not-found');

    const lines = splitLines(newVersion);
    const linesBySide = { old: splitLines(oldVersion), new: lines };
    const comments = listFileComments(review, path, linesBySide);

    return succeed({ path, binary: isBinary(newVersion), lines, comments });
  };
}
