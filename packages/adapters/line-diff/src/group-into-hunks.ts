import type { DiffLine, Hunk } from '@pairview/core';

const CONTEXT_LINES = 3;

export function groupIntoHunks(lines: readonly DiffLine[]): readonly Hunk[] {
  const visibleIndexes = findVisibleIndexes(lines);
  const hunks: Hunk[] = [];
  let hunkLines: DiffLine[] = [];

  for (const [index, line] of lines.entries()) {
    if (!visibleIndexes.has(index)) continue;

    const startsNewHunk = !visibleIndexes.has(index - 1);

    if (startsNewHunk) {
      hunkLines = [];
      hunks.push({ lines: hunkLines });
    }

    hunkLines.push(line);
  }

  return hunks;
}

function findVisibleIndexes(lines: readonly DiffLine[]): ReadonlySet<number> {
  const visibleIndexes = new Set<number>();

  for (const [index, line] of lines.entries()) {
    if (line.kind === 'context') continue;

    const firstIndex = Math.max(0, index - CONTEXT_LINES);
    const lastIndex = index + CONTEXT_LINES;

    for (let visible = firstIndex; visible <= lastIndex; visible += 1) {
      visibleIndexes.add(visible);
    }
  }

  return visibleIndexes;
}
