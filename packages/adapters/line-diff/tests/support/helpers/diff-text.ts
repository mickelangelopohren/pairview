import type { DiffLine, Hunk } from '@pairview/core';

const PREFIXES = Object.freeze({ context: ' ', removed: '-', added: '+' });

export function formatHunks(hunks: readonly Hunk[]): readonly (readonly string[])[] {
  return hunks.map(({ lines }) => lines.map(formatLine));
}

export function numberedLines(count: number): string[] {
  return Array.from({ length: count }, (_, index) => String(index + 1));
}

export function applyHunks(oldLines: readonly string[], hunks: readonly Hunk[]): readonly string[] {
  const result: string[] = [];
  let copiedCount = 0;

  for (const line of hunks.flatMap(({ lines }) => lines)) {
    if (line.kind !== 'added') {
      const unchangedLines = oldLines.slice(copiedCount, line.oldLine - 1);
      result.push(...unchangedLines);
      copiedCount = line.oldLine;
    }

    if (line.kind !== 'removed') result.push(line.text);
  }

  return [...result, ...oldLines.slice(copiedCount)];
}

function formatLine({ kind, text }: DiffLine): string {
  return `${PREFIXES[kind]}${text}`;
}
