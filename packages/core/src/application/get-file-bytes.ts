import { existed } from '../domain/diff.js';
import type { FileVersion } from '../domain/file-version.js';
import { fail, succeed, type Result } from '../domain/result.js';
import {
  compareFile,
  type CompareFilesDependencies,
  type ComparisonMode,
} from './compare-files.js';
import {
  findLoadedReview,
  type FindLoadedReviewDependencies,
  type FindLoadedReviewError,
  type LoadedReviewIds,
} from './find-loaded-review.js';

export type GetFileBytesDependencies = CompareFilesDependencies & FindLoadedReviewDependencies;

export interface GetFileBytesRequest extends LoadedReviewIds {
  readonly path: string;
  readonly mode: ComparisonMode;
}

// The versions of a file that is not text. One is null when the file did not exist, or when its
// bytes can no longer be read: snapshots keep only text (ADR-010).
export interface FileBytes {
  readonly oldBytes: Uint8Array | null;
  readonly newBytes: Uint8Array | null;
}

export type GetFileBytes = (
  request: GetFileBytesRequest,
) => Promise<Result<FileBytes, FindLoadedReviewError | 'file-not-found'>>;

export function createGetFileBytes(dependencies: GetFileBytesDependencies): GetFileBytes {
  return async (request) => {
    const loadedReview = await findLoadedReview(dependencies, request);
    if (!loadedReview.ok) return loadedReview;

    const { path, mode } = request;
    const { repoPath } = loadedReview.value.review;
    const comparison = await compareFile(dependencies, loadedReview.value, mode, path);
    if (!existed(comparison)) return fail('file-not-found');

    async function readBytes(version: FileVersion | null): Promise<Uint8Array | null> {
      if (version?.text !== null) return null;

      const { contentHash } = version;

      return dependencies.git.readBytes({ repoPath, path, contentHash });
    }

    const [oldBytes, newBytes] = await Promise.all([
      readBytes(comparison.oldVersion),
      readBytes(comparison.newVersion),
    ]);

    return succeed({ oldBytes, newBytes });
  };
}
