import { findWordStarts, readWord } from './same-word.js';
import { watchRows } from './watch-rows.js';

export const SAME_WORD_HIGHLIGHT = 'same-word';

// git-diff-view puts code with syntax colours in a different element from plain code.
const CODE_CELL = '.diff-line-content-raw, .diff-line-syntax-raw';

interface TextPiece {
  readonly node: Text;
  readonly start: number;
}

// Every file adds its ranges to one shared highlight, so the style sheet colours it by one name.
const sameWord = new Highlight();

// Colours the other uses of the word selected in this file's code, without touching the rows,
// which git-diff-view draws by itself.
export function highlightSameWord(box: HTMLElement): () => void {
  const listeners = new AbortController();
  let ownRanges: readonly Range[] = [];

  function update(): void {
    for (const range of ownRanges) sameWord.delete(range);

    const word = readSelectedWord(box);
    ownRanges = word === null ? [] : findWordRanges(box, word);

    for (const range of ownRanges) sameWord.add(range);
  }

  CSS.highlights.set(SAME_WORD_HIGHLIGHT, sameWord);
  document.addEventListener('selectionchange', update, { signal: listeners.signal });
  const stopWatching = watchRows(box, update);

  return () => {
    listeners.abort();
    stopWatching();

    for (const range of ownRanges) sameWord.delete(range);
  };
}

function readSelectedWord(box: HTMLElement): string | null {
  const selection = document.getSelection();

  if (selection === null || selection.rangeCount === 0) return null;

  const container = selection.getRangeAt(0).commonAncestorContainer;
  const element = container instanceof Element ? container : container.parentElement;
  const cell = element?.closest(CODE_CELL) ?? null;

  if (cell === null || !box.contains(cell)) return null;

  return readWord(selection.toString());
}

function findWordRanges(box: HTMLElement, word: string): readonly Range[] {
  const ranges: Range[] = [];

  for (const cell of box.querySelectorAll(CODE_CELL)) {
    const pieces = listTextPieces(cell);
    const text = pieces.map((piece) => piece.node.data).join('');

    for (const start of findWordStarts(text, word)) {
      ranges.push(createRange(pieces, start, start + word.length));
    }
  }

  return ranges;
}

// Syntax colouring can split a line's text into many nodes.
function listTextPieces(cell: Element): readonly TextPiece[] {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  const pieces: TextPiece[] = [];
  let start = 0;

  for (let node = walker.nextNode(); node instanceof Text; node = walker.nextNode()) {
    pieces.push({ node, start });
    start += node.data.length;
  }

  return pieces;
}

function createRange(pieces: readonly TextPiece[], start: number, end: number): Range {
  const range = new Range();
  const first = findPiece(pieces, start);
  const last = findPiece(pieces, end - 1);

  range.setStart(first.node, start - first.start);
  range.setEnd(last.node, end - last.start);

  return range;
}

function findPiece(pieces: readonly TextPiece[], offset: number): TextPiece {
  const piece = pieces.findLast((candidate) => candidate.start <= offset);

  if (piece === undefined) throw new Error('The offset is outside the line');

  return piece;
}
