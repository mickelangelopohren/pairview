import type { Hunk, LineDiff } from '@pairview/core';
import { findChanges } from './find-changes.js';
import { groupIntoHunks } from './group-into-hunks.js';
import { numberLines } from './number-lines.js';

const DEFAULT_TIMEOUT_MS = 1000;

export class JsLineDiff implements LineDiff {
  constructor(private readonly timeoutMs = DEFAULT_TIMEOUT_MS) {}

  compare(oldLines: readonly string[], newLines: readonly string[]): readonly Hunk[] {
    const changes = findChanges(oldLines, newLines, this.timeoutMs);
    const lines = numberLines(changes);

    return groupIntoHunks(lines);
  }
}
