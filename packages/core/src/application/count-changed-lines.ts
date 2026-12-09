import { hasBinaryVersion, type DiffLine, type FileComparison } from '../domain/diff.js';
import { splitLines } from '../domain/file-version.js';
import type { LineDiff } from '../ports/line-diff.js';

export interface ChangedLineCounts {
  readonly addedLines: number;
  readonly removedLines: number;
}

export function countChangedLines(
  comparison: FileComparison,
  lineDiff: LineDiff,
): ChangedLineCounts {
  if (hasBinaryVersion(comparison)) return { addedLines: 0, removedLines: 0 };

  const oldLines = splitLines(comparison.oldVersion);
  const newLines = splitLines(comparison.newVersion);
  const isWholeFile = oldLines.length === 0 || newLines.length === 0;

  // Added and deleted files need no comparison, which is the slow part.
  if (isWholeFile) return { addedLines: newLines.length, removedLines: oldLines.length };

  const hunks = lineDiff.compare(oldLines, newLines);
  const lines = hunks.flatMap((hunk) => hunk.lines);

  return { addedLines: countKind(lines, 'added'), removedLines: countKind(lines, 'removed') };
}

function countKind(lines: readonly DiffLine[], kind: DiffLine['kind']): number {
  return lines.filter((line) => line.kind === kind).length;
}
