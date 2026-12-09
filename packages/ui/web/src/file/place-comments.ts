import type { FileDiffResponse } from '@pairview/shared';
import type { FileComment, FileMode } from './file-source.js';

export interface LineComments {
  readonly data: readonly FileComment[];
  // git-diff-view highlights from this line to the one that has the comments.
  readonly fromLine: number;
}

export type CommentsByLine = Readonly<Record<string, LineComments>>;

export interface PlacedComments {
  readonly inline: { readonly oldFile: CommentsByLine; readonly newFile: CommentsByLine };
  // Comments with no line to go under, which are shown above the code so that none is lost.
  readonly above: readonly FileComment[];
}

export function placeComments(
  diff: FileDiffResponse,
  comments: readonly FileComment[],
  mode: FileMode,
): PlacedComments {
  const visibleLines = listVisibleLines(diff, mode);
  const placeable = comments.filter((comment) => {
    return !comment.outdated && visibleLines[comment.side].has(getLastLine(comment));
  });
  const oldComments = placeable.filter((comment) => comment.side === 'old');
  const newComments = placeable.filter((comment) => comment.side === 'new');

  return {
    inline: { oldFile: groupByLine(oldComments), newFile: groupByLine(newComments) },
    above: comments.filter((comment) => !placeable.includes(comment)),
  };
}

export function getLastLine({ line, codeLines }: FileComment): number {
  return line + codeLines.length - 1;
}

function groupByLine(comments: readonly FileComment[]): CommentsByLine {
  const groups = Map.groupBy(comments, getLastLine);
  const entries = [...groups].map(([line, data]) => {
    const fromLine = Math.min(...data.map((comment) => comment.line));

    return [line, { data, fromLine }] as const;
  });

  return Object.fromEntries(entries);
}

function listVisibleLines(
  { hunks, newLines }: FileDiffResponse,
  mode: FileMode,
): Readonly<Record<'old' | 'new', ReadonlySet<number>>> {
  if (mode === 'file') return { old: new Set(), new: new Set(newLines.map((_, i) => i + 1)) };

  const lines = hunks.flatMap((hunk) => hunk.lines);

  return {
    old: new Set(lines.flatMap((line) => ('oldLine' in line ? [line.oldLine] : []))),
    new: new Set(lines.flatMap((line) => ('newLine' in line ? [line.newLine] : []))),
  };
}
