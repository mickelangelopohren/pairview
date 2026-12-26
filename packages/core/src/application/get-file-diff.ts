import {
  existed,
  getFileStatus,
  hasBinaryVersion,
  hasOnlyNewEncoding,
  type FileComparison,
  type FileStatus,
  type Hunk,
} from '../domain/diff.js';
import { listFileComments, type FileComment } from '../domain/file-comments.js';
import { splitLines } from '../domain/file-version.js';
import { fail, succeed, type Result } from '../domain/result.js';
import { isNewEncoding } from '../domain/text-encoding.js';
import type { GitPort } from '../ports/git-port.js';
import type { LineDiff } from '../ports/line-diff.js';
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

export interface GetFileDiffDependencies
  extends CompareFilesDependencies, FindLoadedReviewDependencies {
  readonly lineDiff: LineDiff;
}

export interface GetFileDiffRequest extends LoadedReviewIds {
  readonly path: string;
  readonly mode: ComparisonMode;
}

export interface FileDiff {
  readonly path: string;
  readonly status: FileStatus;
  readonly binary: boolean;
  readonly encodingChanged: boolean;
  readonly onlyEncodingChanged: boolean;
  readonly hunks: readonly Hunk[];
  readonly oldLines: readonly string[];
  readonly newLines: readonly string[];
  readonly comments: readonly FileComment[];
}

export type GetFileDiff = (
  request: GetFileDiffRequest,
) => Promise<Result<FileDiff, FindLoadedReviewError | 'file-not-found'>>;

export function createGetFileDiff(dependencies: GetFileDiffDependencies): GetFileDiff {
  return async (request) => {
    const loadedReview = await findLoadedReview(dependencies, request);
    if (!loadedReview.ok) return loadedReview;

    const { path, mode } = request;
    const comparison = await compareFile(dependencies, loadedReview.value, mode, path);
    const oldLines = splitLines(comparison.oldVersion);
    const newLines = splitLines(comparison.newVersion);
    const linesBySide = { old: oldLines, new: newLines };
    const comments = listFileComments(loadedReview.value.review, path, linesBySide);
    if (!existed(comparison) && comments.length === 0) return fail('file-not-found');

    const status = getFileStatus(comparison);
    const binary = hasBinaryVersion(comparison);
    const onlyEncodingChanged = hasOnlyNewEncoding(comparison);
    const encodingChanged = onlyEncodingChanged || hasNewEncoding(dependencies.git, comparison);
    const hunks = binary ? [] : dependencies.lineDiff.compare(oldLines, newLines);

    return succeed({
      path,
      status,
      binary,
      encodingChanged,
      onlyEncodingChanged,
      hunks,
      oldLines,
      newLines,
      comments,
    });
  };
}

function hasNewEncoding(git: GitPort, { oldVersion, newVersion }: FileComparison): boolean {
  if (oldVersion === null || newVersion === null) return false;

  return isNewEncoding(git.findEncoding(oldVersion), git.findEncoding(newVersion));
}
