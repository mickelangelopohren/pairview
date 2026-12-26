import type { ExtraProps } from 'react-markdown';
import type { LineChange } from '../code/changed-lines.js';

type HtmlElement = NonNullable<ExtraProps['node']>;
type HtmlNode = HtmlElement['children'][number];

interface HtmlParent {
  children: HtmlNode[];
  readonly position?: HtmlElement['position'];
}

export interface ChangedText {
  readonly lines: readonly string[];
  readonly changes: ReadonlyMap<number, LineChange>;
}

interface LineSpan {
  readonly first: number;
  readonly last: number;
}

// Marked as a whole.
const BLOCKS: ReadonlySet<string> = new Set([
  ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'pre', 'tr', 'hr', 'summary', 'dt', 'dd'],
]);
// Never marked: the blocks and the text inside them are, each on its own.
const CONTAINERS: ReadonlySet<string> = new Set([
  ...['ul', 'ol', 'li', 'blockquote', 'table', 'thead', 'tbody', 'tfoot'],
  ...['div', 'section', 'details', 'dl'],
]);

// Adds data-change to the blocks whose lines changed. Runs on the page's elements, which know the
// Markdown lines they came from.
export function markChangedBlocks(parent: HtmlParent, text: ChangedText): void {
  const groups = groupText(parent.children);

  parent.children = groups.flatMap((group, index) => {
    const [first] = group;

    if (first === undefined || group.every(isSpace)) return group;

    if (isBlock(first)) {
      markBlock(first, text);

      return group;
    }

    const span = findTextSpan(parent, groups[index - 1]?.[0], groups[index + 1]?.[0]);

    return markText(group, findChange(span, text));
  });
}

function markBlock(block: HtmlElement, text: ChangedText): void {
  if (CONTAINERS.has(block.tagName)) {
    markChangedBlocks(block, text);

    return;
  }

  if (block.position === undefined) return;

  const { start, end } = block.position;
  block.properties.dataChange = findChange({ first: start.line, last: end.line }, text);
}

// Text directly inside a container, such as a list item's, gets an element that can be marked
// without marking the lists below it.
function markText(nodes: readonly HtmlNode[], change: LineChange | null): readonly HtmlNode[] {
  if (change === null) return nodes;

  const properties = { dataChange: change };

  return [{ type: 'element', tagName: 'div', properties, children: [...nodes] }];
}

// Each block is a group of its own, and so is all the text between two blocks.
function groupText(nodes: readonly HtmlNode[]): readonly (readonly HtmlNode[])[] {
  const groups: HtmlNode[][] = [];
  let text: HtmlNode[] | null = null;

  for (const node of nodes) {
    if (isBlock(node)) {
      groups.push([node]);
      text = null;
    } else if (text === null) {
      text = [node];
      groups.push(text);
    } else {
      text.push(node);
    }
  }

  return groups;
}

function isBlock(node: HtmlNode): node is HtmlElement {
  return node.type === 'element' && (BLOCKS.has(node.tagName) || CONTAINERS.has(node.tagName));
}

function isSpace(node: HtmlNode): boolean {
  return node.type === 'text' && node.value.trim() === '';
}

// rehype-raw loses the lines of some texts, so they come from what is around the text.
function findTextSpan(
  parent: HtmlParent,
  blockBefore: HtmlNode | undefined,
  blockAfter: HtmlNode | undefined,
): LineSpan {
  const endBefore = blockBefore?.position?.end.line;
  const startAfter = blockAfter?.position?.start.line;
  const first = endBefore === undefined ? parent.position?.start.line : endBefore + 1;
  const last = startAfter === undefined ? parent.position?.end.line : startAfter - 1;

  return { first: first ?? 1, last: last ?? 0 };
}

function findChange({ first, last }: LineSpan, { lines, changes }: ChangedText): LineChange | null {
  const numbers = lines
    .slice(first - 1, last)
    .map((line, index) => ({ line, number: first + index }));
  const written = numbers.filter(({ line }) => line.trim() !== '').map(({ number }) => number);

  if (!written.some((number) => changes.has(number))) return null;

  const isAdded = written.every((number) => changes.get(number) === 'added');

  return isAdded ? 'added' : 'changed';
}
