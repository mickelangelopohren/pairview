import { describe, expect, it } from 'vitest';
import type { GetFileContentRequest, LoadedReview } from '../../../src/index.js';
import { expectSuccess } from '../../support/fixtures/review-fixtures.js';
import { binaryFile, changes, textFile } from '../../support/fixtures/snapshot-fixtures.js';
import { comment, open } from '../../support/helpers/show-changes.js';
import { TestApp } from '../../support/helpers/test-app.js';

function requestFor({ review, snapshot }: LoadedReview): GetFileContentRequest {
  return { reviewId: review.id, snapshotId: snapshot.id, path: 'a.ts' };
}

describe('getFileContent', () => {
  it('shows every line of the file with its comments', async () => {
    const app = new TestApp();
    const loaded = await open(app, changes({ 'a.ts': textFile('one\ntwo\n') }));
    await comment(app, loaded, 'a.ts', 'one');

    const content = expectSuccess(await app.getFileContent(requestFor(loaded)));

    expect(content).toMatchObject({
      path: 'a.ts',
      binary: false,
      lines: ['one', 'two'],
      comments: [{ codeLines: ['one'], outdated: false }],
    });
  });

  it('shows no lines for a binary file', async () => {
    const app = new TestApp();
    const loaded = await open(app, changes({ 'a.ts': binaryFile('hash-1') }));

    const content = expectSuccess(await app.getFileContent(requestFor(loaded)));

    expect(content).toMatchObject({ binary: true, lines: [] });
  });

  it('rejects a deleted file', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'a.ts': textFile('old') });
    const loaded = await open(app, changes({ 'a.ts': null }));

    expect(await app.getFileContent(requestFor(loaded))).toEqual({
      ok: false,
      error: 'file-not-found',
    });
  });

  it('rejects a snapshot that is no longer stored', async () => {
    const app = new TestApp();
    const loaded = await open(app, changes({}));

    expect(await app.getFileContent({ ...requestFor(loaded), snapshotId: 'unknown' })).toEqual({
      ok: false,
      error: 'snapshot-not-found',
    });
  });
});
