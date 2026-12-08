import type { Result } from '../domain/result.js';
import type { ReviewTarget } from '../domain/review.js';
import type { ChangedFiles } from '../domain/snapshot.js';

export type CompareError =
  'repo-not-found' | 'base-ref-not-found' | 'head-ref-not-found' | 'no-common-ancestor';

export interface GitPort {
  readChangedFiles(target: ReviewTarget): Promise<Result<ChangedFiles, CompareError>>;
}
