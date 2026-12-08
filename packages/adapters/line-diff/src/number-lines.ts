import type { DiffLine } from '@pairview/core';
import type { Change } from './find-changes.js';

interface LinePosition {
  readonly oldLine: number;
  readonly newLine: number;
}

export function numberLines(changes: readonly Change[]): readonly DiffLine[] {
  const lines: DiffLine[] = [];
  let position: LinePosition = { oldLine: 1, newLine: 1 };

  for (const { kind, texts } of changes) {
    for (const text of texts) {
      const line = createLine(kind, position, text);
      lines.push(line);
      position = moveForward(kind, position);
    }
  }

  return lines;
}

function createLine(kind: Change['kind'], position: LinePosition, text: string): DiffLine {
  const { oldLine, newLine } = position;

  if (kind === 'removed') return { kind, oldLine, text };
  if (kind === 'added') return { kind, newLine, text };

  return { kind, oldLine, newLine, text };
}

function moveForward(kind: Change['kind'], { oldLine, newLine }: LinePosition): LinePosition {
  if (kind === 'removed') return { oldLine: oldLine + 1, newLine };
  if (kind === 'added') return { oldLine, newLine: newLine + 1 };

  return { oldLine: oldLine + 1, newLine: newLine + 1 };
}
