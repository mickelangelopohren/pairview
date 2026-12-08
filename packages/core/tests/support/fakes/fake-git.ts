import {
  fail,
  succeed,
  type ChangedFiles,
  type CompareError,
  type GitPort,
  type Result,
  type ReviewTarget,
} from '../../../src/index.js';

export class FakeGit implements GitPort {
  readonly comparedTargets: ReviewTarget[] = [];
  private result: Result<ChangedFiles, CompareError> = succeed({ baseCommit: 'base', files: [] });

  readChangedFiles({ repoPath, baseRef, headRef }: ReviewTarget): Promise<typeof this.result> {
    this.comparedTargets.push({ repoPath, baseRef, headRef });
    return Promise.resolve(this.result);
  }

  willReturn(changedFiles: ChangedFiles): void {
    this.result = succeed(changedFiles);
  }

  willFailWith(error: CompareError): void {
    this.result = fail(error);
  }
}
