import { DiffModeEnum, DiffView, type DiffFileHighlighter } from '@git-diff-view/react';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { highlightSameWord, SAME_WORD_HIGHLIGHT } from '../../../src/code/highlight-same-word.js';
import { formatWholeFile } from '../../../src/file/unified-text.js';
import { loadHighlighter } from '../../../src/highlight/highlighter.js';
import { findLanguage } from '../../../src/highlight/languages.js';

const CODE_CELL = '.diff-line-content-raw, .diff-line-syntax-raw';
const CART_LINES = Object.freeze([
  'const total = 1;',
  'const subtotal = total + total;',
  'export { total };',
]);
const PRICE_LINES = Object.freeze(['const total = price;']);
const SETTINGS_LINES = Object.freeze([
  '{',
  '  "editor.defaultFormatter": "prettier",',
  '  "editor.formatOnSave": true',
  '}',
]);

interface CodeLook {
  readonly name: string;
  readonly coloured: boolean;
}

const LOOKS: readonly CodeLook[] = Object.freeze([
  { name: 'plain code', coloured: false },
  { name: 'syntax-coloured code', coloured: true },
]);

const stops: (() => void)[] = [];

afterEach(() => {
  for (const stop of stops.splice(0)) stop();

  document.getSelection()?.removeAllRanges();
});

async function renderFile(
  lines: readonly string[],
  look: CodeLook,
  path = 'cart.ts',
): Promise<HTMLElement> {
  const language = findLanguage(path);
  const content = `${lines.join('\n')}\n`;
  const data = {
    oldFile: { fileName: path, fileLang: language, content },
    newFile: { fileName: path, fileLang: language, content },
    hunks: [formatWholeFile(path, lines)],
  };
  const highlighter = look.coloured ? await loadHighlighter(language) : null;
  const screen = await render(<DiffView data={data} {...viewProps(highlighter)} />);
  const box = screen.container;
  const cellClass = look.coloured ? '.diff-line-syntax-raw' : '.diff-line-content-raw';

  await expect.poll(() => box.querySelectorAll(cellClass).length).toBe(lines.length);
  stops.push(highlightSameWord(box));

  return box;
}

function viewProps(highlighter: DiffFileHighlighter | null): object {
  const unified = { diffViewMode: DiffModeEnum.Unified };

  if (highlighter === null) return unified;

  return { ...unified, diffViewHighlight: true, registerHighlighter: highlighter };
}

// Syntax colouring splits a line into many text nodes, so the text is looked for across them.
function selectText(box: HTMLElement, line: number, text: string): void {
  const cell = box.querySelectorAll(CODE_CELL)[line - 1];
  const nodes = listTextNodes(cell ?? box);
  const start = nodes
    .map((node) => node.data)
    .join('')
    .indexOf(text);

  if (start === -1) throw new Error(`"${text}" is not on line ${String(line)}`);

  const [startNode, startOffset] = findOffset(nodes, start);
  const [endNode, endOffset] = findOffset(nodes, start + text.length);

  document.getSelection()?.setBaseAndExtent(startNode, startOffset, endNode, endOffset);
}

function listTextNodes(cell: Element): readonly Text[] {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];

  for (let node = walker.nextNode(); node instanceof Text; node = walker.nextNode()) {
    nodes.push(node);
  }

  return nodes;
}

function findOffset(nodes: readonly Text[], offset: number): [Text, number] {
  let remaining = offset;

  for (const node of nodes) {
    if (remaining <= node.data.length) return [node, remaining];

    remaining -= node.data.length;
  }

  throw new Error('The offset is outside the line');
}

function listHighlighted(): readonly string[] {
  const highlight = CSS.highlights.get(SAME_WORD_HIGHLIGHT);
  const ranges = [...(highlight ?? [])] as Range[];

  return ranges.map((range) => {
    const line = range.startContainer.parentElement?.closest('tr');
    const lineNumber = line?.querySelector('[data-line-new-num]')?.textContent ?? '?';

    return `${lineNumber}: ${range.toString()}`;
  });
}

describe.each(LOOKS)('highlightSameWord in $name', (look) => {
  it('highlights every use of the selected word', async () => {
    const box = await renderFile(CART_LINES, look);

    selectText(box, 1, 'total');

    await expect.poll(listHighlighted).toEqual(['1: total', '2: total', '2: total', '3: total']);
  });

  it('highlights the word inside strings', async () => {
    const box = await renderFile(SETTINGS_LINES, look, '.vscode/settings.json');

    selectText(box, 3, 'editor');

    await expect.poll(listHighlighted).toEqual(['2: editor', '3: editor']);
  });

  it('takes the word when a double click also took the space after it', async () => {
    const box = await renderFile(CART_LINES, look);

    selectText(box, 3, 'total ');

    await expect.poll(() => listHighlighted().length).toBe(4);
  });

  it('highlights nothing when more than one word is selected', async () => {
    const box = await renderFile(CART_LINES, look);

    selectText(box, 1, 'total');
    await expect.poll(() => listHighlighted().length).toBe(4);
    selectText(box, 1, 'const total');

    await expect.poll(listHighlighted).toEqual([]);
  });

  it('clears the highlight when the selection is cleared', async () => {
    const box = await renderFile(CART_LINES, look);

    selectText(box, 1, 'total');
    await expect.poll(() => listHighlighted().length).toBe(4);
    document.getSelection()?.removeAllRanges();

    await expect.poll(listHighlighted).toEqual([]);
  });

  it('highlights only in the file where the word was selected', async () => {
    const cart = await renderFile(CART_LINES, look);
    await renderFile(PRICE_LINES, look);

    selectText(cart, 1, 'total');

    await expect.poll(() => listHighlighted().length).toBe(4);
  });

  it('stops highlighting once it is stopped', async () => {
    const box = await renderFile(CART_LINES, look);

    selectText(box, 1, 'total');
    await expect.poll(() => listHighlighted().length).toBe(4);
    for (const stop of stops.splice(0)) stop();

    expect(listHighlighted()).toEqual([]);
  });
});
