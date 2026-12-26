import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';

const PICTURE = Buffer.from([137, 80, 78, 71, 0, 1]);

describe('file routes', () => {
  it('lists the changed files', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();

    const files = await app.listFiles(opened);

    expect(files).toMatchObject([{ path: 'cart.ts', status: 'modified', viewed: false }]);
  });

  it('shows the diff of a file', async () => {
    const app = await TestApp.start();
    const { review, snapshot } = await app.openReview();
    const query = `snapshotId=${snapshot.id}&path=cart.ts&mode=full`;

    const diff = await app.callOk('GET', `/reviews/${review.id}/files/diff?${query}`);

    const lines = [
      { kind: 'context', oldLine: 1, newLine: 1, text: 'one' },
      { kind: 'removed', oldLine: 2, text: 'two' },
      { kind: 'added', newLine: 2, text: '2' },
    ];
    expect(diff).toMatchObject({ path: 'cart.ts', hunks: [{ lines }] });
  });

  it('shows the content of a file', async () => {
    const app = await TestApp.start();
    const { review, snapshot } = await app.openReview();
    const query = `snapshotId=${snapshot.id}&path=cart.ts`;

    const content = await app.callOk('GET', `/reviews/${review.id}/files/content?${query}`);

    expect(content).toMatchObject({ path: 'cart.ts', lines: ['one', '2'] });
  });

  it('sends the bytes of an image, also when it is not committed', async () => {
    const app = await TestApp.start();
    app.project.write('logo.png', PICTURE);
    const { review, snapshot } = await app.openReview();
    const query = `snapshotId=${snapshot.id}&path=logo.png&mode=full`;

    const bytes = await app.callOk('GET', `/reviews/${review.id}/files/bytes?${query}`);

    expect(bytes).toEqual({ oldBytes: null, newBytes: PICTURE.toString('base64') });
  });

  it('never sends the bytes of a file outside the review', async () => {
    const app = await TestApp.start();
    const { review, snapshot } = await app.openReview();
    const query = `snapshotId=${snapshot.id}&path=../../../../../etc/passwd&mode=full`;

    const response = await app.call('GET', `/reviews/${review.id}/files/bytes?${query}`);

    expect(response).toMatchObject({ status: 404, body: { code: 'file-not-found' } });
  });

  it('never reads a file outside the project', async () => {
    const app = await TestApp.start();
    const { review, snapshot } = await app.openReview();
    const query = `snapshotId=${snapshot.id}&path=../../../../../etc/passwd`;

    const response = await app.call('GET', `/reviews/${review.id}/files/content?${query}`);

    expect(response).toMatchObject({ status: 404, body: { code: 'file-not-found' } });
  });

  it('marks a file as viewed and unmarks it', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    const [file] = await app.listFiles(opened);
    const path = `/reviews/${opened.review.id}/files/viewed`;

    const contentHash = file?.contentHash;
    await app.callOk('PUT', path, { path: 'cart.ts', viewed: true, contentHash });
    expect(await app.listFiles(opened)).toMatchObject([{ viewed: true }]);

    await app.callOk('PUT', path, { path: 'cart.ts', viewed: false });
    expect(await app.listFiles(opened)).toMatchObject([{ viewed: false }]);
  });
});
