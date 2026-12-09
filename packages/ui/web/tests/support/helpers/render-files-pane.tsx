import type { ReactNode } from 'react';
import { render, type RenderResult } from 'vitest-browser-react';

export const FILE_PATHS = Object.freeze(['a.ts', 'b.ts', 'c.ts']);
export const CARD_HEIGHT = 400;
export const PANE_HEIGHT = 300;

interface FilesPaneOptions {
  readonly children?: ReactNode;
  // Browsers keep content in place when something above it grows. Without it, only the code under
  // test can keep a file in place.
  readonly scrollAnchoring?: boolean;
}

// A scrolling pane of file cards, shaped like the review page's.
export function renderFilesPane({
  children,
  scrollAnchoring = true,
}: FilesPaneOptions = {}): Promise<RenderResult> {
  const overflowAnchor = scrollAnchoring ? 'auto' : 'none';

  return render(
    <>
      {children}
      <main style={{ height: PANE_HEIGHT, overflow: 'auto', overflowAnchor }}>
        {FILE_PATHS.map((path) => (
          <section key={path} data-path={path} style={{ height: CARD_HEIGHT }}>
            {path}
          </section>
        ))}
      </main>
    </>,
  );
}

export function getPane(): HTMLElement {
  const pane = document.querySelector('main');

  if (pane === null) throw new Error('There is no files pane');

  return pane;
}

export function getCard(path: string): HTMLElement {
  const card = document.querySelector<HTMLElement>(`section[data-path="${path}"]`);

  if (card === null) throw new Error(`There is no card for ${path}`);

  return card;
}
