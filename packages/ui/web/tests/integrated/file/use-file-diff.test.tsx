import type { FileDiffResponse } from '@pairview/shared';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from 'vitest-browser-react';
import { ClientContext } from '../../../src/client/client-context.js';
import { ClientError } from '../../../src/client/client-error.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import type { FileSource } from '../../../src/file/file-source.js';
import { useFileDiff } from '../../../src/file/use-file-diff.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { createComment, createDiff } from '../../support/fixtures/review-fixtures.js';
import { waitForFrames } from '../../support/helpers/wait-for-frames.js';

interface Request {
  readonly source: FileSource;
  readonly commentsKey: string;
  readonly enabled: boolean;
}

const SOURCE: FileSource = Object.freeze({
  reviewId: 'review-1',
  snapshotId: 'snapshot-1',
  comparison: 'full',
});

const REQUEST: Request = Object.freeze({ source: SOURCE, commentsKey: '', enabled: true });

type GetFileDiff = ReviewClient['getFileDiff'];

function renderFileDiff(getFileDiff: GetFileDiff, request: Request = REQUEST) {
  const client = createFakeClient({ getFileDiff });

  return renderHook((props: Request = request) => useFileDiff({ path: 'a.ts', ...props }), {
    initialProps: request,
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <ClientContext value={client}>{children}</ClientContext>
    ),
  });
}

const answerWith =
  (diff: FileDiffResponse): GetFileDiff =>
  () =>
    Promise.resolve(diff);

describe('useFileDiff', () => {
  it('loads the diff of the file', async () => {
    const getFileDiff = vi.fn(answerWith(createDiff()));
    const { result } = await renderFileDiff(getFileDiff);

    await expect.poll(() => result.current.file?.diff).toEqual(createDiff());
    expect(getFileDiff).toHaveBeenCalledExactlyOnceWith('review-1', {
      snapshotId: 'snapshot-1',
      path: 'a.ts',
      mode: 'full',
    });
  });

  it('waits until it is enabled', async () => {
    const getFileDiff = vi.fn(answerWith(createDiff()));
    const { result, rerender } = await renderFileDiff(getFileDiff, { ...REQUEST, enabled: false });

    expect(getFileDiff).not.toHaveBeenCalled();
    expect(result.current).toEqual({ file: null, error: null });

    await rerender(REQUEST);

    await expect.poll(() => result.current.file).not.toBeNull();
  });

  it('says why the file could not be loaded', async () => {
    const getFileDiff = (): Promise<never> => Promise.reject(new ClientError('The file is gone.'));
    const { result } = await renderFileDiff(getFileDiff);

    await expect.poll(() => result.current.error).toBe('The file is gone.');
    expect(result.current.file).toBeNull();
  });

  it('keeps the loaded file when loading it again fails', async () => {
    const getFileDiff = vi.fn(answerWith(createDiff()));
    const { result, rerender } = await renderFileDiff(getFileDiff);
    await expect.poll(() => result.current.file).not.toBeNull();
    getFileDiff.mockRejectedValueOnce(new ClientError('The file is gone.'));

    await rerender({ ...REQUEST, commentsKey: 'comment-1@later' });

    await expect.poll(() => result.current.error).toBe('The file is gone.');
    expect(result.current.file?.diff).toEqual(createDiff());
  });

  it('loads the comments again when they change, keeping the same code', async () => {
    const comment = createComment();
    const getFileDiff = vi.fn(answerWith(createDiff()));
    const { result, rerender } = await renderFileDiff(getFileDiff);
    await expect.poll(() => result.current.file).not.toBeNull();
    const firstDiff = result.current.file?.diff;
    getFileDiff.mockImplementation(answerWith(createDiff({ comments: [comment] })));

    await rerender({ ...REQUEST, commentsKey: 'comment-1@later' });

    await expect.poll(() => result.current.file?.comments).toEqual([comment]);
    expect(result.current.file?.diff).toBe(firstDiff);
  });

  it('takes the new code when the file changed', async () => {
    const getFileDiff = vi.fn(answerWith(createDiff()));
    const { result, rerender } = await renderFileDiff(getFileDiff);
    await expect.poll(() => result.current.file).not.toBeNull();
    const changedDiff = createDiff({ newLines: ['one', 'two', 'three', 'five'] });
    getFileDiff.mockImplementation(answerWith(changedDiff));

    await rerender({ ...REQUEST, source: { ...SOURCE, snapshotId: 'snapshot-2' } });

    await expect.poll(() => result.current.file?.diff).toEqual(changedDiff);
  });

  it('ignores an answer that arrives after the request changed', async () => {
    const late = Promise.withResolvers<FileDiffResponse>();
    const getFileDiff = vi.fn<GetFileDiff>(() => late.promise);
    const { result, rerender } = await renderFileDiff(getFileDiff);
    const currentDiff = createDiff({ newLines: ['current'] });
    getFileDiff.mockImplementation(answerWith(currentDiff));

    await rerender({ ...REQUEST, source: { ...SOURCE, comparison: 'round' } });
    await expect.poll(() => result.current.file?.diff).toEqual(currentDiff);
    late.resolve(createDiff({ newLines: ['late'] }));
    await late.promise;
    await waitForFrames();

    expect(result.current.file?.diff).toEqual(currentDiff);
  });
});
