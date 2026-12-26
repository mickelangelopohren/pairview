import { describe, expect, it } from 'vitest';
import type { GetFileBytesRequest, LoadedReview } from '../../../src/index.js';
import { expectSuccess } from '../../support/fixtures/review-fixtures.js';
import { binaryFile, changes, textFile } from '../../support/fixtures/snapshot-fixtures.js';
import { open } from '../../support/helpers/show-changes.js';
import { TestApp } from '../../support/helpers/test-app.js';

const OLD_BYTES = Uint8Array.of(1);
const NEW_BYTES = Uint8Array.of(2);

function requestFor({ review, snapshot }: LoadedReview): GetFileBytesRequest {
  return { reviewId: review.id, snapshotId: snapshot.id, path: 'logo.png', mode: 'full' };
}

describe('getFileBytes', () => {
  it('reads both versions of a file that is not text', async () => {
    const app = new TestApp();
    app.git.bytesByHash.set('old', OLD_BYTES).set('new', NEW_BYTES);
    app.git.hasCommit('base-commit', { 'logo.png': binaryFile('old') });
    const loaded = await open(app, changes({ 'logo.png': binaryFile('new') }));

    const bytes = expectSuccess(await app.getFileBytes(requestFor(loaded)));

    expect(bytes).toEqual({ oldBytes: OLD_BYTES, newBytes: NEW_BYTES });
  });

  it('has no version from before a new file, nor from after a deleted one', async () => {
    const app = new TestApp();
    app.git.bytesByHash.set('old', OLD_BYTES).set('new', NEW_BYTES);
    app.git.hasCommit('base-commit', { 'gone.png': binaryFile('old') });
    const loaded = await open(app, changes({ 'logo.png': binaryFile('new'), 'gone.png': null }));
    const request = requestFor(loaded);

    const added = expectSuccess(await app.getFileBytes(request));
    const deleted = expectSuccess(await app.getFileBytes({ ...request, path: 'gone.png' }));

    expect(added).toEqual({ oldBytes: null, newBytes: NEW_BYTES });
    expect(deleted).toEqual({ oldBytes: OLD_BYTES, newBytes: null });
  });

  it('still answers when a version can no longer be read', async () => {
    const app = new TestApp();
    app.git.bytesByHash.set('new', NEW_BYTES);
    app.git.hasCommit('base-commit', { 'logo.png': binaryFile('lost') });
    const loaded = await open(app, changes({ 'logo.png': binaryFile('new') }));

    const bytes = expectSuccess(await app.getFileBytes(requestFor(loaded)));

    expect(bytes).toEqual({ oldBytes: null, newBytes: NEW_BYTES });
  });

  it('leaves out a version that is text, which the diff has', async () => {
    const app = new TestApp();
    const text = textFile('a pointer to the image');
    app.git.bytesByHash.set(text.contentHash, OLD_BYTES).set('new', NEW_BYTES);
    app.git.hasCommit('base-commit', { 'logo.png': text });
    const loaded = await open(app, changes({ 'logo.png': binaryFile('new') }));

    const bytes = expectSuccess(await app.getFileBytes(requestFor(loaded)));

    expect(bytes).toEqual({ oldBytes: null, newBytes: NEW_BYTES });
  });

  it('rejects a file that is not in the review, and an unknown snapshot', async () => {
    const app = new TestApp();
    const loaded = await open(app, changes({}));
    const request = requestFor(loaded);

    expect(await app.getFileBytes(request)).toEqual({ ok: false, error: 'file-not-found' });
    expect(await app.getFileBytes({ ...request, snapshotId: 'unknown' })).toEqual({
      ok: false,
      error: 'snapshot-not-found',
    });
  });
});
