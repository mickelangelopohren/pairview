import type {
  ChangedFiles,
  ComparisonMode,
  FileSummary,
  LoadedReview,
} from '../../../src/index.js';
import { expectSuccess, TARGET } from '../fixtures/review-fixtures.js';
import type { TestApp } from './test-app.js';

export async function open(app: TestApp, changedFiles: ChangedFiles): Promise<LoadedReview> {
  app.git.willReturn(changedFiles);
  return expectSuccess(await app.openReview(TARGET));
}

export async function sendThenRefresh(
  app: TestApp,
  { review, snapshot }: LoadedReview,
  changedFiles: ChangedFiles,
): Promise<LoadedReview> {
  const ids = { reviewId: review.id, roundId: review.openRound.id, snapshotId: snapshot.id };
  expectSuccess(await app.sendReview(ids));
  app.git.willReturn(changedFiles);
  return expectSuccess(await app.refreshReview(review.id));
}

export async function comment(
  app: TestApp,
  { review }: LoadedReview,
  path: string,
  codeLine: string,
  side: 'old' | 'new' = 'new',
): Promise<void> {
  const result = await app.addComment({
    reviewId: review.id,
    roundId: review.openRound.id,
    path,
    side,
    line: 1,
    codeLines: [codeLine],
    body: 'Please fix',
  });
  expectSuccess(result);
}

export async function listFiles(
  app: TestApp,
  { review, snapshot }: LoadedReview,
  mode: ComparisonMode,
): Promise<readonly FileSummary[]> {
  const request = { reviewId: review.id, snapshotId: snapshot.id, mode };
  return expectSuccess(await app.getChangedFiles(request));
}

export async function listStatuses(
  app: TestApp,
  loaded: LoadedReview,
  mode: ComparisonMode,
): Promise<Readonly<Record<string, string>>> {
  const files = await listFiles(app, loaded, mode);
  return Object.fromEntries(files.map(({ path, status }) => [path, status]));
}
