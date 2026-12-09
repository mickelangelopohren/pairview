import type { FileDiffResponse } from '@pairview/shared';

type Hunk = FileDiffResponse['hunks'][number];
type DiffLine = Hunk['lines'][number];

const PREFIXES = Object.freeze({ added: '+', context: ' ', removed: '-' });

// git-diff-view reads a diff in the format that git prints.
export function formatHunks(path: string, hunks: readonly Hunk[]): string {
  const texts = hunks.map((hunk) => formatHunk(hunk.lines));

  return joinFile(path, texts);
}

// The whole file, as a diff in which nothing changed.
export function formatWholeFile(path: string, lines: readonly string[]): string {
  const contextLines = lines.map((text, index): DiffLine => {
    return { kind: 'context', oldLine: index + 1, newLine: index + 1, text };
  });

  return joinFile(path, [formatHunk(contextLines)]);
}

function joinFile(path: string, hunks: readonly string[]): string {
  // A name with a line break would end the header early.
  const name = path.replaceAll(/[\r\n]/g, ' ');

  return [`--- a/${name}`, `+++ b/${name}`, ...hunks, ''].join('\n');
}

function formatHunk(lines: readonly DiffLine[]): string {
  const oldRange = formatRange(lines.flatMap((line) => ('oldLine' in line ? [line.oldLine] : [])));
  const newRange = formatRange(lines.flatMap((line) => ('newLine' in line ? [line.newLine] : [])));
  const texts = lines.map((line) => `${PREFIXES[line.kind]}${line.text}`);

  return [`@@ -${oldRange} +${newRange} @@`, ...texts].join('\n');
}

function formatRange(lineNumbers: readonly number[]): string {
  const firstLine = lineNumbers[0] ?? 0;

  return `${String(firstLine)},${String(lineNumbers.length)}`;
}
