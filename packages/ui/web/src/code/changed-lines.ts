import type { FileDiffResponse } from '@pairview/shared';

type Hunk = FileDiffResponse['hunks'][number];

export type LineChange = 'added' | 'changed';

// An added line next to a removed one counts as changed, as editors show it.
export function findLineChanges(hunks: readonly Hunk[]): ReadonlyMap<number, LineChange> {
  const changes = new Map<number, LineChange>();

  for (const { lines } of hunks) {
    let followsRemoved = false;

    for (const line of lines) {
      if (line.kind === 'added') changes.set(line.newLine, followsRemoved ? 'changed' : 'added');
      if (line.kind === 'removed') followsRemoved = true;
      if (line.kind === 'context') followsRemoved = false;
    }
  }

  return changes;
}
