import type { FileBytesResponse, FileDiffResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { render, type RenderResult } from 'vitest-browser-react';
import { ClientContext } from '../../../src/client/client-context.js';
import { ClientError } from '../../../src/client/client-error.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { ImagePreview } from '../../../src/preview/image-preview.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { createDiff } from '../../support/fixtures/review-fixtures.js';

const SOURCE = Object.freeze({
  reviewId: 'review-1',
  snapshotId: 'snapshot-1',
  comparison: 'full',
} as const);

function drawImage(width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  return canvas.toDataURL('image/png').replace(/^.*,/, '');
}

const OLD_IMAGE = drawImage(30, 20);
const NEW_IMAGE = drawImage(60, 40);

function createImageDiff(changes: Partial<FileDiffResponse> = {}): FileDiffResponse {
  const lines = { hunks: [], oldLines: [], newLines: [] };

  return createDiff({ path: 'logo.png', binary: true, ...lines, ...changes });
}

function answerWith(bytes: FileBytesResponse): Partial<ReviewClient> {
  return { getFileBytes: () => Promise.resolve(bytes) };
}

function renderImages(
  client: Partial<ReviewClient>,
  diff = createImageDiff(),
): Promise<RenderResult> {
  return render(
    <ClientContext value={createFakeClient(client)}>
      <ImagePreview diff={diff} source={SOURCE} />
    </ClientContext>,
  );
}

describe('ImagePreview', () => {
  it('shows a replaced image beside the one before it', async () => {
    const getFileBytes = vi.fn(() => Promise.resolve({ oldBytes: OLD_IMAGE, newBytes: NEW_IMAGE }));
    const screen = await renderImages({ getFileBytes });

    await expect.element(screen.getByRole('img', { name: 'Before' })).toBeVisible();
    await expect.element(screen.getByRole('img', { name: 'Replaced' })).toBeVisible();
    await expect.element(screen.getByText('30 × 20')).toBeVisible();
    await expect.element(screen.getByText('60 × 40')).toBeVisible();
    expect(getFileBytes).toHaveBeenCalledExactlyOnceWith('review-1', {
      snapshotId: 'snapshot-1',
      path: 'logo.png',
      mode: 'full',
    });
  });

  it('shows only the new image when the one before is gone', async () => {
    const screen = await renderImages(answerWith({ oldBytes: null, newBytes: NEW_IMAGE }));

    await expect.element(screen.getByRole('img', { name: 'Replaced' })).toBeVisible();
    expect(screen.getByRole('img').elements()).toHaveLength(1);
  });

  it('leaves out an old version that only stands for the image, as with Git LFS', async () => {
    const bytes = { oldBytes: btoa('version https://git-lfs'), newBytes: NEW_IMAGE };
    const diff = createImageDiff({ oldLines: ['version https://git-lfs'] });
    const screen = await renderImages(answerWith(bytes), diff);

    await expect.element(screen.getByRole('img', { name: 'Replaced' })).toBeVisible();
    await expect.element(screen.getByText('Before')).not.toBeInTheDocument();
  });

  it.each([
    ['added', 'New', { oldBytes: null, newBytes: NEW_IMAGE }],
    ['deleted', 'Deleted', { oldBytes: OLD_IMAGE, newBytes: null }],
    ['unchanged', 'Unchanged', { oldBytes: NEW_IMAGE, newBytes: NEW_IMAGE }],
  ] as const)('shows one image that is %s', async (status, label, bytes) => {
    const screen = await renderImages(answerWith(bytes), createImageDiff({ status }));

    await expect.element(screen.getByRole('img', { name: label })).toBeVisible();
    expect(screen.getByRole('img').elements()).toHaveLength(1);
  });

  it('says that it is loading', async () => {
    const { promise } = Promise.withResolvers<FileBytesResponse>();
    const screen = await renderImages({ getFileBytes: () => promise });

    await expect.element(screen.getByRole('status')).toHaveTextContent('Loading the image…');
  });

  it('says when the image can no longer be read', async () => {
    const screen = await renderImages(answerWith({ oldBytes: null, newBytes: null }));

    await expect.element(screen.getByText(/^Replaced\. This image cannot be shown/)).toBeVisible();
  });

  it('says when the file is not really an image', async () => {
    const bytes = { oldBytes: null, newBytes: btoa('not an image') };
    const screen = await renderImages(answerWith(bytes));

    await expect
      .element(screen.getByText('This is not an image that the browser can show.'))
      .toBeVisible();
  });

  it('says when a replaced image is no longer an image but text', async () => {
    const bytes = { oldBytes: OLD_IMAGE, newBytes: btoa('now just text') };
    const diff = createImageDiff({ newLines: ['now just text'] });
    const screen = await renderImages(answerWith(bytes), diff);

    await expect.element(screen.getByRole('img', { name: 'Before' })).toBeVisible();
    await expect
      .element(screen.getByText('This is not an image that the browser can show.'))
      .toBeVisible();
  });

  it('says why loading failed', async () => {
    const getFileBytes = (): Promise<never> => Promise.reject(new ClientError('Refused.'));
    const screen = await renderImages({ getFileBytes });

    await expect.element(screen.getByText('Refused.')).toBeVisible();
  });

  it('draws both versions of an SVG image from its text', async () => {
    const drawSvg = (width: number): string[] => [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="10">`,
      '<rect width="5" height="5" fill="#f00"/><text>100% é</text></svg>',
    ];
    const lines = { oldLines: drawSvg(11), newLines: drawSvg(22) };
    const screen = await renderImages({}, createDiff({ path: 'logo.svg', ...lines }));

    await expect.element(screen.getByText('11 × 10')).toBeVisible();
    await expect.element(screen.getByText('22 × 10')).toBeVisible();
  });

  it('runs no script of an SVG image', async () => {
    const script = '<script>parent.hacked = window.hacked = true</script>';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9">';
    const newLines = [`${svg}${script}</svg>`];
    const screen = await renderImages({}, createDiff({ path: 'a.svg', oldLines: [], newLines }));

    await expect.element(screen.getByText('9 × 9')).toBeVisible();
    expect(window).not.toHaveProperty('hacked');
  });
});
