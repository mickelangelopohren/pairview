import type { DiffLine, Hunk, LineDiff } from '../../../src/index.js';

export class FakeLineDiff implements LineDiff {
  compare(oldLines: readonly string[], newLines: readonly string[]): readonly Hunk[] {
    const removed = oldLines.map((text, index): DiffLine => {
      return { kind: 'removed', oldLine: index + 1, text };
    });
    const added = newLines.map((text, index): DiffLine => {
      return { kind: 'added', newLine: index + 1, text };
    });

    return [{ lines: [...removed, ...added] }];
  }
}
