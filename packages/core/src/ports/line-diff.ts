import type { Hunk } from '../domain/diff.js';

export interface LineDiff {
  compare(oldLines: readonly string[], newLines: readonly string[]): readonly Hunk[];
}
