import type { DiffFileHighlighter } from '@git-diff-view/react';
import type { FileDiffResponse } from '@pairview/shared';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { CodeView } from '../../../src/file/code-view.js';
import type { FileMode } from '../../../src/file/file-source.js';
import type { PlacedComments } from '../../../src/file/place-comments.js';
import { ReviewEndedContext } from '../../../src/review/review-ended-context.js';
import { createFakeClient } from '../fakes/fake-review-client.js';
import { createDiff } from '../fixtures/review-fixtures.js';
import { renderWithSession, type SessionScreen } from './render-with-session.js';
import '@git-diff-view/react/styles/diff-view.css';
import '../../../src/styles/code.css';

export interface CodeViewOptions {
  readonly client?: ReviewClient;
  readonly diff?: FileDiffResponse;
  readonly mode?: FileMode;
  readonly comments?: PlacedComments['inline'];
  readonly highlighter?: DiffFileHighlighter | null;
  readonly ended?: boolean;
}

const NO_COMMENTS: PlacedComments['inline'] = Object.freeze({ oldFile: {}, newFile: {} });

// The code view inside a scrolling pane, with the styles that place its + buttons.
export function renderCodeView(options: CodeViewOptions = {}): Promise<SessionScreen> {
  const { client = createFakeClient(), diff = createDiff(), mode = 'diff' } = options;
  const { comments = NO_COMMENTS, highlighter = null, ended = false } = options;

  return renderWithSession(client, () => (
    <ReviewEndedContext value={ended}>
      <main style={{ height: 400, overflow: 'auto' }}>
        <CodeView
          diff={diff}
          mode={mode}
          theme="dark"
          comments={comments}
          highlighter={highlighter}
        />
      </main>
    </ReviewEndedContext>
  ));
}

export function getRow(side: 'old' | 'new', line: number): HTMLTableRowElement {
  const number = document.querySelector(`[data-line-${side}-num="${String(line)}"]`);
  const row = number?.closest('tr');

  if (row === null || row === undefined)
    throw new Error(`There is no ${side} line ${String(line)}`);

  return row;
}

export function getPlusButton(side: 'old' | 'new', line: number): HTMLElement {
  const button = getRow(side, line).querySelector<HTMLElement>('.diff-add-widget');

  if (button === null) throw new Error(`Line ${String(line)} has no + button`);

  return button;
}

export function getNumberCell(side: 'old' | 'new', line: number): HTMLElement {
  const cell = getRow(side, line).querySelector<HTMLElement>('td.diff-line-num');

  if (cell === null) throw new Error(`Line ${String(line)} has no number cell`);

  return cell;
}
