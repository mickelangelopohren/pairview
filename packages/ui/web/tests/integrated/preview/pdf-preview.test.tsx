import type { FileBytesResponse, FileDiffResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { render, type RenderResult } from 'vitest-browser-react';
import { ClientContext } from '../../../src/client/client-context.js';
import { ClientError } from '../../../src/client/client-error.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { PdfPreview } from '../../../src/preview/pdf-preview.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { createDiff } from '../../support/fixtures/review-fixtures.js';

const SOURCE = Object.freeze({
  reviewId: 'review-1',
  snapshotId: 'snapshot-1',
  comparison: 'full',
} as const);
const CLOSING_PART = 'trailer << /Root 1 0 R >>';
const OLD_TEXT = `%PDF-old ${CLOSING_PART}`;
const NEW_TEXT = `%PDF-new \xe2\x00 ${CLOSING_PART}`;
const BOTH: FileBytesResponse = Object.freeze({
  oldBytes: btoa(OLD_TEXT),
  newBytes: btoa(NEW_TEXT),
});

function answerWith(bytes: FileBytesResponse): Partial<ReviewClient> {
  return { getFileBytes: () => Promise.resolve(bytes) };
}

// The browser of the tests has no PDF viewer, so the tests say whether it does.
function renderPdf(
  client: Partial<ReviewClient>,
  { status = 'modified', hasViewer = true }: PdfOptions = {},
): Promise<RenderResult> {
  vi.spyOn(navigator, 'pdfViewerEnabled', 'get').mockReturnValue(hasViewer);
  const diff = createDiff({ path: 'docs/plan.pdf', binary: true, status });

  return render(
    <ClientContext value={createFakeClient(client)}>
      <PdfPreview diff={diff} source={SOURCE} />
    </ClientContext>,
  );
}

interface PdfOptions {
  readonly status?: FileDiffResponse['status'];
  readonly hasViewer?: boolean;
}

async function readFrame(screen: RenderResult): Promise<Response> {
  await expect.element(screen.getByTitle('docs/plan.pdf')).toBeVisible();
  const address = screen.container.querySelector('iframe')?.src ?? '';

  return fetch(address);
}

async function readBytes(response: Response): Promise<string> {
  return String.fromCharCode(...new Uint8Array(await response.arrayBuffer()));
}

describe('PdfPreview', () => {
  it.each([
    ['added', 'New', NEW_TEXT],
    ['modified', 'Replaced', NEW_TEXT],
    ['deleted', 'Deleted', OLD_TEXT],
  ] as const)('shows a PDF that is %s', async (status, label, text) => {
    const screen = await renderPdf(answerWith(BOTH), { status });

    await expect.element(screen.getByText(label)).toBeVisible();
    expect(await readBytes(await readFrame(screen))).toBe(text);
  });

  it('never lets the file open as anything but a PDF', async () => {
    const page = btoa(`<script>alert(1)</script>%PDF- ${CLOSING_PART}`);
    const screen = await renderPdf(answerWith({ oldBytes: null, newBytes: page }));

    const response = await readFrame(screen);

    expect(response.headers.get('content-type')).toBe('application/pdf');
  });

  it('asks the viewer to leave out its page thumbnails', async () => {
    const screen = await renderPdf(answerWith(BOTH));

    const frame = screen.getByTitle('docs/plan.pdf');

    await expect.element(frame).toHaveAttribute('src', expect.stringMatching(/#navpanes=0$/));
  });

  it('says when the file is not really a PDF', async () => {
    const screen = await renderPdf(answerWith({ oldBytes: null, newBytes: btoa('<h1>Page</h1>') }));

    await expect.element(screen.getByText(/^Replaced\. This is not a PDF/)).toBeVisible();
    expect(screen.container.querySelector('iframe')).toBeNull();
  });

  it('says when the PDF is damaged, and offers a download', async () => {
    const damaged = { oldBytes: null, newBytes: btoa('%PDF-1.7 cut short') };
    const screen = await renderPdf(answerWith(damaged));

    await expect.element(screen.getByText(/^Replaced\. This PDF is damaged/)).toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: 'Download it' }))
      .toHaveAttribute('download', 'plan.pdf');
    expect(screen.container.querySelector('iframe')).toBeNull();
  });

  it('frees the file when it closes', async () => {
    const screen = await renderPdf(answerWith(BOTH));
    await expect.element(screen.getByTitle('docs/plan.pdf')).toBeVisible();
    const address = screen.container.querySelector('iframe')?.src ?? '';

    await screen.unmount();

    await expect(fetch(address)).rejects.toThrow();
  });

  it('offers a download when the browser has no PDF viewer', async () => {
    const screen = await renderPdf(answerWith(BOTH), { hasViewer: false });

    const link = screen.getByRole('link', { name: 'Download it' });

    await expect.element(link).toHaveAttribute('download', 'plan.pdf');
    expect(screen.container.querySelector('iframe')).toBeNull();
  });

  it('says that it is loading', async () => {
    const { promise } = Promise.withResolvers<FileBytesResponse>();
    const screen = await renderPdf({ getFileBytes: () => promise });

    await expect.element(screen.getByRole('status')).toHaveTextContent('Loading the PDF…');
  });

  it('says when the PDF can no longer be read', async () => {
    const screen = await renderPdf(answerWith({ oldBytes: BOTH.oldBytes, newBytes: null }));

    await expect.element(screen.getByText(/^Replaced\. This PDF cannot be shown/)).toBeVisible();
  });

  it('says why loading failed', async () => {
    const getFileBytes = (): Promise<never> => Promise.reject(new ClientError('Refused.'));
    const screen = await renderPdf({ getFileBytes });

    await expect.element(screen.getByText('Refused.')).toBeVisible();
  });
});
