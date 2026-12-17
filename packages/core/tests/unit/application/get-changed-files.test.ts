import { describe, expect, it } from 'vitest';
import { changes, textFile } from '../../support/fixtures/snapshot-fixtures.js';
import { expectSuccess, TARGET } from '../../support/fixtures/review-fixtures.js';
import {
  comment,
  listFiles,
  listStatuses,
  open,
  sendThenRefresh,
} from '../../support/helpers/show-changes.js';
import { TestApp } from '../../support/helpers/test-app.js';

describe('getChangedFiles', () => {
  it('shows added, modified and deleted files, sorted by path', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'b.ts': textFile('old'), 'c.ts': textFile('old') });
    const loaded = await open(
      app,
      changes({ 'c.ts': null, 'b.ts': textFile('new'), 'a.ts': textFile('new') }),
    );

    const files = await listFiles(app, loaded, 'full');

    expect(files.map(({ path, status }) => [path, status])).toEqual([
      ['a.ts', 'added'],
      ['b.ts', 'modified'],
      ['c.ts', 'deleted'],
    ]);
  });

  it('compares round 1 with the base branch', async () => {
    const app = new TestApp();
    const loaded = await open(app, changes({ 'a.ts': textFile('new') }));

    expect(await listStatuses(app, loaded, 'round')).toEqual({ 'a.ts': 'added' });
  });

  describe('since the last round', () => {
    it('shows only the files that changed after sending', async () => {
      const app = new TestApp();
      const opened = await open(app, changes({ 'a.ts': textFile('1'), 'b.ts': textFile('1') }));
      const loaded = await sendThenRefresh(
        app,
        opened,
        changes({ 'a.ts': textFile('1'), 'b.ts': textFile('2') }),
      );

      expect(await listStatuses(app, loaded, 'round')).toEqual({ 'b.ts': 'modified' });
      expect(await listStatuses(app, loaded, 'full')).toEqual({ 'a.ts': 'added', 'b.ts': 'added' });
    });

    it('shows a file that matched the base branch when sending', async () => {
      const app = new TestApp();
      app.git.hasCommit('base-commit', { 'a.ts': textFile('base') });
      const opened = await open(app, changes({}));
      const loaded = await sendThenRefresh(app, opened, changes({ 'a.ts': textFile('new') }));

      expect(await listStatuses(app, loaded, 'round')).toEqual({ 'a.ts': 'modified' });
    });

    it('shows a file reverted to the base branch after sending', async () => {
      const app = new TestApp();
      app.git.hasCommit('base-commit', { 'a.ts': textFile('base') });
      const opened = await open(app, changes({ 'a.ts': textFile('new') }));
      const loaded = await sendThenRefresh(app, opened, changes({}));

      expect(await listStatuses(app, loaded, 'round')).toEqual({ 'a.ts': 'modified' });
      expect(await listStatuses(app, loaded, 'full')).toEqual({});
    });

    it('shows a new file that was removed after sending', async () => {
      const app = new TestApp();
      const opened = await open(app, changes({ 'a.ts': textFile('new') }));
      const loaded = await sendThenRefresh(app, opened, changes({}));

      expect(await listStatuses(app, loaded, 'round')).toEqual({ 'a.ts': 'deleted' });
    });

    it('leaves out changes merged into the base branch by others', async () => {
      const app = new TestApp();
      app.git.hasCommit('base-1', { 'other.ts': textFile('1') });
      app.git.hasCommit('base-2', { 'other.ts': textFile('2') });
      const opened = await open(app, changes({ 'a.ts': textFile('1') }, 'base-1'));
      const loaded = await sendThenRefresh(
        app,
        opened,
        changes({ 'a.ts': textFile('2') }, 'base-2'),
      );

      expect(await listStatuses(app, loaded, 'round')).toEqual({ 'a.ts': 'modified' });
    });

    it('shows nothing right after sending', async () => {
      const app = new TestApp();
      const files = changes({ 'a.ts': textFile('1') });
      const loaded = await sendThenRefresh(app, await open(app, files), files);

      expect(await listStatuses(app, loaded, 'round')).toEqual({});
    });
  });

  it('shows the files as loaded, even if they changed on disk', async () => {
    const app = new TestApp();
    const loaded = await open(app, changes({ 'a.ts': textFile('1') }));
    app.git.willReturn(changes({ 'b.ts': textFile('2') }));

    expect(await listStatuses(app, loaded, 'full')).toEqual({ 'a.ts': 'added' });
  });

  it('marks viewed files until their content changes', async () => {
    const app = new TestApp();
    const opened = await open(app, changes({ 'a.ts': textFile('1') }));
    const [file] = await listFiles(app, opened, 'full');
    const viewedHash = file?.contentHash ?? null;
    await app.setViewed({
      reviewId: opened.review.id,
      path: 'a.ts',
      viewed: true,
      contentHash: viewedHash,
    });

    expect(await listFiles(app, opened, 'full')).toMatchObject([{ viewed: true }]);

    app.git.willReturn(changes({ 'a.ts': textFile('2') }));
    const refreshed = expectSuccess(await app.refreshReview(opened.review.id));

    expect(await listFiles(app, refreshed, 'full')).toMatchObject([{ viewed: false }]);
  });

  it('counts the added and removed lines', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'b.ts': textFile('1\n'), 'c.ts': textFile('1\n2\n') });
    const loaded = await open(
      app,
      changes({ 'a.ts': textFile('1\n2\n'), 'b.ts': textFile('2\n3\n'), 'c.ts': null }),
    );

    expect(await listFiles(app, loaded, 'full')).toMatchObject([
      { path: 'a.ts', addedLines: 2, removedLines: 0 },
      { path: 'b.ts', addedLines: 2, removedLines: 1 },
      { path: 'c.ts', addedLines: 0, removedLines: 2 },
    ]);
  });

  it('counts the comments of every round', async () => {
    const app = new TestApp();
    const opened = await open(app, changes({ 'a.ts': textFile('1'), 'b.ts': textFile('1') }));
    await comment(app, opened, 'a.ts', '1');
    const loaded = await sendThenRefresh(
      app,
      opened,
      changes({ 'a.ts': textFile('2'), 'b.ts': textFile('1') }),
    );
    await comment(app, loaded, 'a.ts', '2');

    const files = await listFiles(app, loaded, 'full');

    expect(files.map(({ commentCount }) => commentCount)).toEqual([2, 0]);
  });

  it('keeps a file with unsent comments listed after it is reverted', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'a.ts': textFile('base') });
    const opened = await open(app, changes({ 'a.ts': textFile('new') }));
    await comment(app, opened, 'a.ts', 'new');
    app.git.willReturn(changes({}));
    const refreshed = expectSuccess(await app.refreshReview(opened.review.id));

    expect(await listStatuses(app, refreshed, 'full')).toEqual({ 'a.ts': 'unchanged' });
  });

  it('keeps the files commented in the last round, even if the agent changed nothing', async () => {
    const app = new TestApp();
    const files = changes({ 'a.ts': textFile('1'), 'b.ts': textFile('1') });
    const opened = await open(app, files);
    await comment(app, opened, 'a.ts', '1');
    const loaded = await sendThenRefresh(app, opened, files);

    expect(await listStatuses(app, loaded, 'round')).toEqual({ 'a.ts': 'unchanged' });
  });

  it('keeps a file commented in the last round after it is reverted', async () => {
    const app = new TestApp();
    app.git.hasCommit('base-commit', { 'a.ts': textFile('base') });
    const opened = await open(app, changes({ 'a.ts': textFile('new') }));
    await comment(app, opened, 'a.ts', 'new');
    const loaded = await sendThenRefresh(app, opened, changes({}));

    expect(await listStatuses(app, loaded, 'full')).toEqual({ 'a.ts': 'unchanged' });
  });

  it('leaves out the files commented only in older rounds', async () => {
    const app = new TestApp();
    const files = changes({ 'a.ts': textFile('1') });
    const opened = await open(app, files);
    await comment(app, opened, 'a.ts', '1');
    const secondRound = await sendThenRefresh(app, opened, files);
    const thirdRound = await sendThenRefresh(app, secondRound, files);

    expect(await listStatuses(app, thirdRound, 'round')).toEqual({});
  });

  it('rejects an unknown review', async () => {
    const request = { reviewId: 'unknown', snapshotId: 'unknown', mode: 'full' } as const;

    expect(await new TestApp().getChangedFiles(request)).toEqual({
      ok: false,
      error: 'review-not-found',
    });
  });

  it('rejects the snapshot of another review', async () => {
    const app = new TestApp();
    const { review } = await open(app, changes({}));
    const other = expectSuccess(await app.openReview({ ...TARGET, headRef: 'fix/tax' }));

    expect(
      await app.getChangedFiles({
        reviewId: review.id,
        snapshotId: other.snapshot.id,
        mode: 'full',
      }),
    ).toEqual({ ok: false, error: 'snapshot-not-found' });
  });
});
