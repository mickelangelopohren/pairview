import type { DiffLine } from '@pairview/core';
import { diffArrays } from 'diff';

export interface Change {
  readonly kind: DiffLine['kind'];
  readonly texts: readonly string[];
}

export function findChanges(
  oldLines: readonly string[],
  newLines: readonly string[],
  timeoutMs: number,
): readonly Change[] {
  const differences = diffArrays([...oldLines], [...newLines], { timeout: timeoutMs });

  if (differences === undefined) return replaceAll(oldLines, newLines);

  return differences.map(({ added, removed, value }) => {
    const kind = getKind(added, removed);

    return { kind, texts: value };
  });
}

// Comparing two large and very different files can take minutes, so the library may time out.
function replaceAll(oldLines: readonly string[], newLines: readonly string[]): readonly Change[] {
  return [
    { kind: 'removed', texts: oldLines },
    { kind: 'added', texts: newLines },
  ];
}

function getKind(added: boolean, removed: boolean): Change['kind'] {
  if (added) return 'added';
  if (removed) return 'removed';

  return 'context';
}
