import { useState, type ReactElement } from 'react';
import { render, type RenderResult } from 'vitest-browser-react';
import { ClientContext } from '../../../src/client/client-context.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { ReviewPage } from '../../../src/review/review-page.js';
import type { Settings } from '../../../src/settings/settings.js';
import '@git-diff-view/react/styles/diff-view.css';
import '../../../src/styles/base.css';
import '../../../src/styles/review.css';
import '../../../src/styles/tree.css';
import '../../../src/styles/file.css';
import '../../../src/styles/code.css';

export const TARGET = Object.freeze({
  repoId: 'shop-id',
  projectName: 'shop',
  baseRef: 'main',
  headRef: 'feature',
});

export const SETTINGS: Settings = Object.freeze({
  theme: 'dark',
  codeTheme: 'match',
  allFilesMode: 'diff',
  compactDiff: false,
  compactFile: true,
});

export const PAGE_HEIGHT = 700;

interface ReviewPageOptions {
  readonly settings?: Settings;
  readonly onLeave?: () => void;
}

// The review page with the app's styles, at a fixed height so that its files pane scrolls.
export function renderReviewPage(
  client: ReviewClient,
  { settings = SETTINGS, onLeave = () => undefined }: ReviewPageOptions = {},
): Promise<RenderResult> {
  return render(
    <ClientContext value={client}>
      <div style={{ height: PAGE_HEIGHT }}>
        <PageWithSettings settings={settings} onLeave={onLeave} />
      </div>
    </ClientContext>,
  );
}

function PageWithSettings(props: Required<ReviewPageOptions>): ReactElement {
  const [settings, setSettings] = useState(props.settings);

  function changeSettings(changes: Partial<Settings>): void {
    setSettings((oldSettings) => ({ ...oldSettings, ...changes }));
  }

  return (
    <ReviewPage
      target={TARGET}
      settings={settings}
      onChangeSettings={changeSettings}
      onLeave={props.onLeave}
    />
  );
}

export function getFilesPane(): HTMLElement {
  const pane = document.querySelector('main');

  if (pane === null) throw new Error('There is no files pane');

  return pane;
}

export function getFileCard(path: string): HTMLElement {
  const card = document.querySelector<HTMLElement>(`section[data-path="${path}"]`);

  if (card === null) throw new Error(`There is no card for ${path}`);

  return card;
}

// How far the file's card is from the top of the files pane.
export function measureFromTop(path: string): number {
  const paneTop = getFilesPane().getBoundingClientRect().top;

  return getFileCard(path).getBoundingClientRect().top - paneTop;
}
