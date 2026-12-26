import { describe, expect, it, vi } from 'vitest';
import type { RenderResult } from 'vitest-browser-react';
import type { FileComment } from '../../../src/file/file-source.js';
import { LazyMarkdownPreview } from '../../../src/preview/lazy-markdown-preview.js';
import { MarkdownPreview } from '../../../src/preview/markdown-preview.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { createComment, createDiff } from '../../support/fixtures/review-fixtures.js';
import { renderWithSession } from '../../support/helpers/render-with-session.js';

const DIFF = createDiff({ path: 'a.md', newLines: ['# Title'] });

async function renderLazily(
  loadPreview?: () => Promise<typeof MarkdownPreview>,
  comments: readonly FileComment[] = [],
): Promise<RenderResult> {
  const { screen } = await renderWithSession(createFakeClient(), () => (
    <LazyMarkdownPreview
      diff={DIFF}
      comments={comments}
      theme="dark"
      {...(loadPreview !== undefined && { loadPreview })}
    />
  ));

  return screen;
}

describe('LazyMarkdownPreview', () => {
  it('says that it is loading until the preview arrives', async () => {
    const loading = Promise.withResolvers<typeof MarkdownPreview>();
    const loadPreview = () => loading.promise;
    const screen = await renderLazily(loadPreview);

    await expect.element(screen.getByRole('status')).toHaveTextContent('Loading preview…');

    loading.resolve(MarkdownPreview);

    await expect.element(screen.getByRole('heading', { name: 'Title' })).toBeVisible();
    await expect.element(screen.getByRole('status')).not.toBeInTheDocument();
  });

  it('says so when the preview cannot be loaded', async () => {
    const logError = vi.spyOn(console, 'error').mockReturnValue(undefined);
    const loadPreview = () => Promise.reject(new Error('Failed to fetch'));
    const screen = await renderLazily(loadPreview);

    await expect.element(screen.getByText(/^The preview could not be loaded/)).toBeVisible();
    expect(logError).toHaveBeenCalled();
  });

  it('keeps the comments when the preview cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockReturnValue(undefined);
    const loadPreview = () => Promise.reject(new Error('Failed to fetch'));
    const screen = await renderLazily(loadPreview, [createComment()]);

    await expect.element(screen.getByText('Why?')).toBeVisible();
  });

  it('loads the real preview by itself', async () => {
    const screen = await renderLazily();

    await expect.element(screen.getByRole('heading', { name: 'Title' })).toBeVisible();
  });
});
