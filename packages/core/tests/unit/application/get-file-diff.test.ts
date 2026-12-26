import { describe, expect, it } from 'vitest';
import type { ComparisonMode, FileDiff, LoadedReview } from '../../../src/index.js';
import { expectSuccess } from '../../support/fixtures/review-fixtures.js';
import { binaryFile, changes, textFile } from '../../support/fixtures/snapshot-fixtures.js';
import { comment, open, sendThenRefresh } from '../../support/helpers/show-changes.js';
import { TestApp } from '../../support/helpers/test-app.js';

async function diff(
  app: TestApp,
  { review, snapshot }: LoadedReview,
  mode: ComparisonMode,
): Promise<FileDiff> {
  const request = { reviewId: review.id, snapshotId: snapshot.id, path: 'a.ts', mode };
  return expectSuccess(await app.getFileDiff(request));
}

describe('getFileDiff', () => {
  it('compares the file with the base branch', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'a.ts': textFile('old\n') });
    const loaded = await open(app, changes({ 'a.ts': textFile('new\n') }));

    expect(await diff(app, loaded, 'full')).toEqual({
      path: 'a.ts',
      status: 'modified',
      binary: false,
      encodingChanged: false,
      onlyEncodingChanged: false,
      hunks: [
        {
          lines: [
            { kind: 'removed', oldLine: 1, text: 'old' },
            { kind: 'added', newLine: 1, text: 'new' },
          ],
        },
      ],
      oldLines: ['old'],
      newLines: ['new'],
      comments: [],
    });
  });

  it('compares the file with the last sent round', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'a.ts': textFile('base') });
    const opened = await open(app, changes({ 'a.ts': textFile('sent') }));
    const loaded = await sendThenRefresh(app, opened, changes({ 'a.ts': textFile('fixed') }));

    const { hunks } = await diff(app, loaded, 'round');

    expect(hunks[0]?.lines.map(({ text }) => text)).toEqual(['sent', 'fixed']);
  });

  it('tells when only the encoding changed', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'a.ts': { contentHash: 'old-hash', text: 'olá' } });
    const loaded = await open(app, changes({ 'a.ts': { contentHash: 'new-hash', text: 'olá' } }));

    expect(await diff(app, loaded, 'full')).toMatchObject({
      status: 'modified',
      encodingChanged: true,
      onlyEncodingChanged: true,
    });
  });

  it('tells when the encoding changed along with some lines', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'a.ts': { contentHash: 'old-hash', text: 'olá' } });
    app.git.encodingsByHash.set('old-hash', 'older');
    const loaded = await open(app, changes({ 'a.ts': textFile('olá, mundo') }));

    expect(await diff(app, loaded, 'full')).toMatchObject({
      encodingChanged: true,
      onlyEncodingChanged: false,
    });
  });

  it('tells of no new encoding for a new file', async () => {
    const app = new TestApp();
    const loaded = await open(app, changes({ 'a.ts': textFile('olá') }));

    expect(await diff(app, loaded, 'full')).toMatchObject({ encodingChanged: false });
  });

  it('shows no lines for a binary file', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'a.ts': binaryFile('hash-1') });
    const loaded = await open(app, changes({ 'a.ts': binaryFile('hash-2') }));

    expect(await diff(app, loaded, 'full')).toMatchObject({
      status: 'modified',
      binary: true,
      onlyEncodingChanged: false,
      hunks: [],
    });
  });

  it('shows the comments of sent and open rounds', async () => {
    const app = new TestApp();
    const opened = await open(app, changes({ 'a.ts': textFile('1'), 'b.ts': textFile('1') }));
    await comment(app, opened, 'a.ts', '1');
    await comment(app, opened, 'b.ts', '1');
    const loaded = await sendThenRefresh(app, opened, changes({ 'a.ts': textFile('2') }));
    await comment(app, loaded, 'a.ts', '2');

    const { comments } = await diff(app, loaded, 'round');

    expect(comments).toMatchObject([
      { path: 'a.ts', codeLines: ['1'], roundNumber: 1, roundStatus: 'sent', outdated: true },
      { path: 'a.ts', codeLines: ['2'], roundNumber: 2, roundStatus: 'open', outdated: false },
    ]);
  });

  it('never shows a comment on the whole file as outdated', async () => {
    const app = new TestApp();
    const opened = await open(app, changes({ 'a.ts': textFile('1') }));
    const { id: reviewId, openRound } = opened.review;
    const place = { path: 'a.ts', wholeFile: true } as const;
    await app.addComment({ ...place, reviewId, roundId: openRound.id, body: 'Split it' });
    const loaded = await sendThenRefresh(app, opened, changes({ 'a.ts': textFile('2') }));

    const { comments } = await diff(app, loaded, 'full');

    expect(comments).toMatchObject([{ ...place, body: 'Split it', outdated: false }]);
  });

  it('checks comments on removed lines against the old file', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'a.ts': textFile('old') });
    const loaded = await open(app, changes({ 'a.ts': textFile('new') }));
    await comment(app, loaded, 'a.ts', 'old', 'old');

    expect(await diff(app, loaded, 'full')).toMatchObject({ comments: [{ outdated: false }] });
  });

  it('still shows the comments of a file that no longer exists', async () => {
    const app = new TestApp();
    const opened = await open(app, changes({ 'a.ts': textFile('new') }));
    await comment(app, opened, 'a.ts', 'new');
    app.git.willReturn(changes({}));
    const refreshed = expectSuccess(await app.refreshReview(opened.review.id));

    expect(await diff(app, refreshed, 'full')).toMatchObject({
      status: 'unchanged',
      comments: [{ outdated: true }],
    });
  });

  it('rejects an unknown file', async () => {
    const app = new TestApp();
    const { review, snapshot } = await open(app, changes({}));
    const ids = { reviewId: review.id, snapshotId: snapshot.id };

    expect(await app.getFileDiff({ ...ids, path: 'unknown.ts', mode: 'full' })).toEqual({
      ok: false,
      error: 'file-not-found',
    });
  });

  it('rejects an unknown review', async () => {
    const request = { reviewId: 'x', snapshotId: 'x', path: 'a.ts', mode: 'full' } as const;

    expect(await new TestApp().getFileDiff(request)).toEqual({
      ok: false,
      error: 'review-not-found',
    });
  });
});
