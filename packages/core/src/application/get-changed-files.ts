import { getFileStatus, type FileComparison, type FileStatus } from '../domain/diff.js';
import { countFileComments, listCommentedPaths } from '../domain/file-comments.js';
import type { LineDiff } from '../ports/line-diff.js';
import { countChangedLines } from './count-changed-lines.js';
import { succeed, type Result } from '../domain/result.js';
import type { Review } from '../domain/review.js';
import { isViewed } from '../domain/viewed-files.js';
import type { ContentHash } from '../domain/file-state.js';
import {
  compareAllFiles,
  type CompareFilesDependencies,
  type ComparisonMode,
} from './compare-files.js';
import {
  findLoadedReview,
  type FindLoadedReviewDependencies,
  type FindLoadedReviewError,
  type LoadedReviewIds,
} from './find-loaded-review.js';

export interface GetChangedFilesDependencies
  extends CompareFilesDependencies, FindLoadedReviewDependencies {
  readonly lineDiff: LineDiff;
}

export interface GetChangedFilesRequest extends LoadedReviewIds {
  readonly mode: ComparisonMode;
}

export interface FileSummary {
  readonly path: string;
  readonly status: FileStatus;
  readonly contentHash: ContentHash;
  readonly viewed: boolean;
  readonly commentCount: number;
  readonly addedLines: number;
  readonly removedLines: number;
}

export type GetChangedFiles = (
  request: GetChangedFilesRequest,
) => Promise<Result<readonly FileSummary[], FindLoadedReviewError>>;

export function createGetChangedFiles(dependencies: GetChangedFilesDependencies): GetChangedFiles {
  return async (request) => {
    const loadedReview = await findLoadedReview(dependencies, request);
    if (!loadedReview.ok) return loadedReview;

    const { review } = loadedReview.value;
    const comparisons = await compareAllFiles(dependencies, loadedReview.value, request.mode);
    const commentedPaths = listCommentedPaths(review);
    const listedFiles = comparisons.filter((comparison) => {
      return hasChanged(comparison) || commentedPaths.has(comparison.path);
    });
    const summaries = listedFiles.map((comparison) => {
      return summarizeFile(review, comparison, dependencies.lineDiff);
    });

    return succeed(summaries);
  };
}

function hasChanged(comparison: FileComparison): boolean {
  return getFileStatus(comparison) !== 'unchanged';
}

function summarizeFile(
  review: Review,
  comparison: FileComparison,
  lineDiff: LineDiff,
): FileSummary {
  const { path, newVersion } = comparison;
  const contentHash = newVersion?.contentHash ?? null;

  return {
    path,
    status: getFileStatus(comparison),
    contentHash,
    viewed: isViewed(review, path, contentHash),
    commentCount: countFileComments(review, path),
    ...countChangedLines(comparison, lineDiff),
  };
}
