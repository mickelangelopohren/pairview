import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { LazyMarkdownPreview } from '../../../src/preview/lazy-markdown-preview.js';
import { MarkdownPreview } from '../../../src/preview/markdown-preview.js';
import { createDiff } from '../../support/fixtures/review-fixtures.js';

const DIFF = createDiff({ path: 'a.md', newLines: ['# Title'] });

describe('LazyMarkdownPreview', () => {
  it('says that it is loading until the preview arrives', async () => {
    const loading = Promise.withResolvers<typeof MarkdownPreview>();
    const loadPreview = () => loading.promise;
    const screen = await render(<LazyMarkdownPreview diff={DIFF} loadPreview={loadPreview} />);

    await expect.element(screen.getByRole('status')).toHaveTextContent('Loading preview…');

    loading.resolve(MarkdownPreview);

    await expect.element(screen.getByRole('heading', { name: 'Title' })).toBeVisible();
    await expect.element(screen.getByRole('status')).not.toBeInTheDocument();
  });

  it('says so when the preview cannot be loaded', async () => {
    const logError = vi.spyOn(console, 'error').mockReturnValue(undefined);
    const loadPreview = () => Promise.reject(new Error('Failed to fetch'));
    const screen = await render(<LazyMarkdownPreview diff={DIFF} loadPreview={loadPreview} />);

    await expect.element(screen.getByText(/^The preview could not be loaded/)).toBeVisible();
    expect(logError).toHaveBeenCalled();
  });

  it('loads the real preview by itself', async () => {
    const screen = await render(<LazyMarkdownPreview diff={DIFF} />);

    await expect.element(screen.getByRole('heading', { name: 'Title' })).toBeVisible();
  });
});
