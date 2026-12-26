import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RenderResult } from 'vitest-browser-react';
import type { DiagramTheme } from '../../../src/preview/diagram-theme-context.js';
import { MarkdownPreview } from '../../../src/preview/markdown-preview.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { createDiff, createReview } from '../../support/fixtures/review-fixtures.js';
import { renderWithSession } from '../../support/helpers/render-with-session.js';
import '../../../src/styles/base.css';
import '../../../src/styles/preview.css';

const FLOWCHART = ['```mermaid', 'flowchart LR', '  A[Start] --> B[Finish]', '```'];
const addComment = vi.fn(() => Promise.resolve(createReview()));

async function renderPreview(
  newLines: readonly string[],
  theme: DiagramTheme = 'dark',
): Promise<RenderResult> {
  const diff = createDiff({ path: 'a.md', status: 'added', newLines, oldLines: [], hunks: [] });
  const { screen } = await renderWithSession(createFakeClient({ addComment }), () => (
    <MarkdownPreview diff={diff} comments={[]} theme={theme} />
  ));

  return screen;
}

async function readDrawing(screen: RenderResult): Promise<string> {
  const image = screen.getByRole('img', { name: /^Mermaid diagram/ });
  await expect.element(image).toBeVisible();

  return decodeURIComponent(image.element().getAttribute('src') ?? '');
}

beforeEach(() => {
  addComment.mockClear();
});

describe('a Mermaid diagram', () => {
  it.each([
    ['flowchart', FLOWCHART],
    ['sequence', ['```mermaid', 'sequenceDiagram', '  Start->>Finish: Go', '```']],
    ['state', ['```mermaid', 'stateDiagram-v2', '  Start --> Finish', '```']],
    ['pie', ['```mermaid', 'pie', '  "Start" : 1', '  "Finish" : 2', '```']],
  ])('shows as a drawing: %s', async (_, lines) => {
    const screen = await renderPreview(lines);
    const drawing = await readDrawing(screen);
    const image = screen.getByRole('img').element() as HTMLImageElement;

    expect(drawing).toContain('Start');
    expect(drawing).toContain('Finish');
    await expect.poll(() => image.naturalWidth).toBeGreaterThan(0);
    await expect.element(screen.getByText('-->')).not.toBeInTheDocument();
  });

  it('is drawn for the theme of the page', async () => {
    const dark = await renderPreview(FLOWCHART, 'dark');
    const darkDrawing = await readDrawing(dark);
    await dark.unmount();
    const light = await renderPreview(FLOWCHART, 'light');

    expect(await readDrawing(light)).not.toBe(darkDrawing);
  });

  it('never runs what is written in it', async () => {
    const attack = '<img src=x onerror="window.name=\'attacked\'">';
    const lines = ['```mermaid', 'flowchart LR', `  A["${attack}"] --> B`, '```'];
    const screen = await renderPreview(lines);

    await readDrawing(screen);

    expect(window.name).not.toBe('attacked');
    expect(screen.container.querySelector('.markdown svg')).toBeNull();
  });

  it.each([
    ['a mistake', ['flowchart LR', '  A --> --> B'], /Line 2 of its code: Expected a node/],
    ['an unknown type', ['My words'], /Its first line names no type of diagram/],
    ['nothing in it', [], /Its first line names no type of diagram/],
    ['too much text', ['flowchart LR', '  A --> B;'.repeat(6000)], /over the limit/],
  ])('shows what is wrong and the code, with %s', async (_, code, reason) => {
    const screen = await renderPreview(['```mermaid', ...code, '```']);

    await expect.element(screen.getByText(reason)).toBeVisible();
    expect(screen.container.querySelector('pre')?.textContent).toBe(code.join('\n'));
  });

  it('shows the code when the browser cannot show the drawing', async () => {
    const screen = await renderPreview(FLOWCHART);
    await readDrawing(screen);

    screen.getByRole('img').element().dispatchEvent(new Event('error'));

    await expect.element(screen.getByText('This diagram could not be shown.')).toBeVisible();
    expect(screen.container.querySelector('pre')?.textContent).toContain('A[Start] --> B[Finish]');
  });

  it('gets one comment for all of its lines', async () => {
    const screen = await renderPreview(['# Title', '', ...FLOWCHART]);

    await screen.getByRole('button', { name: 'Comment on lines 3 to 6' }).click();
    await screen.getByLabelText('Comment', { exact: true }).fill('Why?');
    await screen.getByRole('button', { name: 'Add comment' }).click();

    expect(addComment).toHaveBeenCalledWith(
      'review-1',
      expect.objectContaining({ line: 3, codeLines: FLOWCHART }),
    );
  });
});
