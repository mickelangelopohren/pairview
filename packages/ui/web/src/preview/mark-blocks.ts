import type { ExtraProps } from 'react-markdown';
import type { LineChange } from '../code/changed-lines.js';

export type HtmlElement = NonNullable<ExtraProps['node']>;
type HtmlNode = HtmlElement['children'][number];

export interface HtmlParent {
  children: HtmlNode[];
  readonly position?: HtmlElement['position'];
}

export interface MarkdownLines {
  readonly lines: readonly string[];
  readonly changes: ReadonlyMap<number, LineChange>;
}

interface LineSpan {
  readonly first: number;
  readonly last: number;
}

// Elements that React replaces: see block-elements.tsx.
export const ADD_COMMENT = 'add-comment';
export const BLOCK_COMMENTS = 'block-comments';
export const ROW_COMMENTS = 'row-comments';
export const CODE_BLOCK = 'code-block';
export const MERMAID_DIAGRAM = 'mermaid-diagram';

// What those elements know about their block.
export interface BlockProperties {
  // The lines a new comment on the block is about.
  readonly firstLine: number;
  readonly lastLine: number;
  // The lines whose comments show under the block. They go up to the next block, so that no line
  // of the file is left out.
  readonly ownsFrom: number;
  readonly ownsTo: number;
}

// A code block has a place for comments on each of its lines.
export interface CodeBlockProperties extends BlockProperties {
  readonly code: string;
  readonly languageClass: string;
  readonly firstCodeLine: number;
  // One for each line, empty when it did not change.
  readonly lineChanges: readonly string[];
}

const HTML_CODE = /<pre\b/i;
const MERMAID_CLASS = 'language-mermaid';

// Marked as a whole.
const BLOCKS: ReadonlySet<string> = new Set([
  ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'pre', 'tr', 'hr', 'summary', 'dt', 'dd'],
]);
// Too small for a comment, or HTML allows nothing next to them.
const WITHOUT_COMMENTS: ReadonlySet<string> = new Set(['hr', 'summary', 'dt', 'dd']);
// Never marked: the blocks and the text inside them are, each on its own.
const CONTAINERS: ReadonlySet<string> = new Set([
  ...['ul', 'ol', 'li', 'blockquote', 'table', 'thead', 'tbody', 'tfoot'],
  ...['div', 'section', 'details', 'dl'],
]);

// Shows which blocks changed, and gives each one a place for comments. Runs on the page's
// elements, which know the Markdown lines they came from.
export function markBlocks(page: HtmlParent, markdown: MarkdownLines): void {
  const marker = new BlockMarker(markdown);

  marker.markChildren(page);
  marker.shareLines(page);
}

class BlockMarker {
  private readonly spots: HtmlElement[] = [];

  constructor(private readonly markdown: MarkdownLines) {}

  markChildren(parent: HtmlParent): void {
    const groups = groupText(parent.children);

    parent.children = groups.flatMap((group, index) => {
      const [first] = group;

      if (first === undefined || group.every(isSpace)) return group;

      if (isBlock(first)) return this.markBlock(first);

      const span = findTextSpan(parent, groups[index - 1]?.[0], groups[index + 1]?.[0]);

      return this.addSpot(group, span);
    });
  }

  // Each block gets the lines from its own first one to the next block's.
  shareLines(page: HtmlParent): void {
    if (this.spots.length === 0) {
      const spot = createElement(BLOCK_COMMENTS, { firstLine: 1, lastLine: 1 });
      page.children.push(spot);
      this.spots.push(spot);
    }

    const spots = this.spots.toSorted((one, other) => getFirstLine(one) - getFirstLine(other));

    spots.forEach((spot, index) => {
      const next = spots[index + 1];
      spot.properties.ownsFrom = index === 0 ? 1 : getFirstLine(spot);
      spot.properties.ownsTo =
        next === undefined ? this.markdown.lines.length : getFirstLine(next) - 1;
    });
  }

  private markBlock(block: HtmlElement): readonly HtmlNode[] {
    if (CONTAINERS.has(block.tagName)) {
      this.markChildren(block);

      return [block];
    }

    if (block.position === undefined) return [block];

    const span = { first: block.position.start.line, last: block.position.end.line };

    if (block.tagName === 'tr') return this.addRowSpot(block, span);

    if (block.tagName === 'pre') return this.addCodeSpot(block, span);

    if (!WITHOUT_COMMENTS.has(block.tagName)) return this.addSpot([block], span);

    block.properties.dataChange = findChange(span, this.markdown);

    return [block];
  }

  private addSpot(nodes: readonly HtmlNode[], span: LineSpan): readonly HtmlNode[] {
    const lines = trimSpan(span, this.markdown.lines);

    // HTML can put many blocks on one line. A comment on any of them is about that line.
    if (this.spots.some((spot) => getFirstLine(spot) === lines.firstLine)) return nodes;

    const box = createElement(
      'div',
      { className: ['block'], dataChange: findChange(span, this.markdown) },
      [...nodes, createElement(ADD_COMMENT, lines)],
    );

    return [box, this.createSpot(BLOCK_COMMENTS, lines)];
  }

  // A row can only be next to other rows, so its button goes inside its first cell.
  private addRowSpot(row: HtmlElement, span: LineSpan): readonly HtmlNode[] {
    const lines = trimSpan(span, this.markdown.lines);
    const cells = row.children.filter((node) => node.type === 'element');
    cells[0]?.children.push(createElement(ADD_COMMENT, lines));
    row.properties.dataChange = findChange(span, this.markdown);

    return [row, this.createSpot(ROW_COMMENTS, { ...lines, columns: cells.length })];
  }

  private addCodeSpot(block: HtmlElement, span: LineSpan): readonly HtmlNode[] {
    const { code, languageClass, firstLine } = readCode(block);

    // HTML can put anything in a code block. Then its lines are not known.
    if (code === null) return this.addSpot([block], span);

    if (languageClass === MERMAID_CLASS) {
      return this.addSpot([createElement(MERMAID_DIAGRAM, { code })], span);
    }

    const lineCount = code.split('\n').length;
    const isHtml = HTML_CODE.test(this.markdown.lines[span.first - 1] ?? '');
    // The lines around the code, such as ```, are not a part of it. Indented code has none.
    const hasFence = !isHtml && span.last - span.first + 1 > lineCount;
    const firstCodeLine = hasFence ? span.first + 1 : (firstLine ?? span.first);
    const lineChanges = Array.from({ length: lineCount }, (_, index) => {
      const line = firstCodeLine + index;
      const first = index === 0 ? span.first : line;
      const last = index === lineCount - 1 ? span.last : line;

      return findChange({ first, last }, this.markdown) ?? '';
    });
    const properties = { firstLine: span.first, lastLine: span.last, firstCodeLine };

    return [this.createSpot(CODE_BLOCK, { ...properties, code, languageClass, lineChanges })];
  }

  private createSpot(tagName: string, properties: HtmlElement['properties']): HtmlElement {
    const spot = createElement(tagName, properties);
    this.spots.push(spot);

    return spot;
  }
}

function createElement(
  tagName: string,
  properties: HtmlElement['properties'],
  children: HtmlNode[] = [],
): HtmlElement {
  return { type: 'element', tagName, properties: { ...properties }, children };
}

function readCode(block: HtmlElement): {
  readonly code: string | null;
  readonly languageClass: string;
  readonly firstLine?: number | undefined;
} {
  const [element, ...others] = block.children;
  const isCode = element?.type === 'element' && element.tagName === 'code' && others.length === 0;

  if (!isCode) return { code: null, languageClass: '' };

  const texts = element.children.map((node) => (node.type === 'text' ? node.value : null));
  const code = texts.includes(null) ? null : texts.join('').replace(/\n$/, '');
  const { className } = element.properties;

  return {
    code,
    languageClass: Array.isArray(className) ? className.join(' ') : '',
    firstLine: element.position?.start.line,
  };
}

function getFirstLine({ properties }: HtmlElement): number {
  return Number(properties.firstLine);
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

function findChange(span: LineSpan, { lines, changes }: MarkdownLines): LineChange | null {
  const written = listWrittenLines(span, lines);

  if (!written.some((number) => changes.has(number))) return null;

  const isAdded = written.every((number) => changes.get(number) === 'added');

  return isAdded ? 'added' : 'changed';
}

// Without the empty lines at its ends.
function trimSpan(
  span: LineSpan,
  lines: readonly string[],
): Pick<BlockProperties, 'firstLine' | 'lastLine'> {
  const written = listWrittenLines(span, lines);
  const firstLine = written.at(0) ?? span.first;

  return { firstLine, lastLine: written.at(-1) ?? firstLine };
}

function listWrittenLines({ first, last }: LineSpan, lines: readonly string[]): readonly number[] {
  const numbered = lines
    .slice(first - 1, last)
    .map((line, index) => ({ line, number: first + index }));

  return numbered.filter(({ line }) => line.trim() !== '').map(({ number }) => number);
}
