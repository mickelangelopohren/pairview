import type { DiffLine } from '@pairview/core';
import { describe, expect, it } from 'vitest';
import { JsLineDiff } from '../../src/index.js';
import { applyHunks, formatHunks, numberedLines } from '../support/helpers/diff-text.js';

const lineDiff = new JsLineDiff();

function replaceLines(lines: readonly string[], ...lineNumbers: readonly number[]): string[] {
  return lines.map((line, index) => (lineNumbers.includes(index + 1) ? 'changed' : line));
}

describe('JsLineDiff', () => {
  it('finds nothing when the files are equal', () => {
    expect(lineDiff.compare(['a', 'b'], ['a', 'b'])).toEqual([]);
    expect(lineDiff.compare([], [])).toEqual([]);
  });

  it('numbers removed, added and unchanged lines on each side', () => {
    const hunks = lineDiff.compare(['a', 'old', 'z'], ['a', 'new 1', 'new 2', 'z']);

    expect(hunks).toEqual([
      {
        lines: [
          { kind: 'context', oldLine: 1, newLine: 1, text: 'a' },
          { kind: 'removed', oldLine: 2, text: 'old' },
          { kind: 'added', newLine: 2, text: 'new 1' },
          { kind: 'added', newLine: 3, text: 'new 2' },
          { kind: 'context', oldLine: 3, newLine: 4, text: 'z' },
        ],
      },
    ]);
  });

  it('shows every line of a new or deleted file', () => {
    expect(formatHunks(lineDiff.compare([], ['a', 'b']))).toEqual([['+a', '+b']]);
    expect(formatHunks(lineDiff.compare(['a', 'b'], []))).toEqual([['-a', '-b']]);
  });

  it('notices changes in spaces, blank lines and line endings', () => {
    expect(formatHunks(lineDiff.compare(['a'], [' a']))).toEqual([['-a', '+ a']]);
    expect(formatHunks(lineDiff.compare(['a'], ['a', '']))).toEqual([[' a', '+']]);
    expect(formatHunks(lineDiff.compare(['a\r'], ['a']))).toEqual([['-a\r', '+a']]);
  });

  it('shows three unchanged lines around a change', () => {
    const lines = numberedLines(20);

    expect(formatHunks(lineDiff.compare(lines, replaceLines(lines, 10)))).toEqual([
      [' 7', ' 8', ' 9', '-10', '+changed', ' 11', ' 12', ' 13'],
    ]);
  });

  it('keeps changes together when six unchanged lines separate them', () => {
    const lines = numberedLines(20);

    expect(lineDiff.compare(lines, replaceLines(lines, 5, 12))).toHaveLength(1);
  });

  it('splits changes when seven unchanged lines separate them', () => {
    const lines = numberedLines(20);

    expect(formatHunks(lineDiff.compare(lines, replaceLines(lines, 5, 13)))).toEqual([
      [' 2', ' 3', ' 4', '-5', '+changed', ' 6', ' 7', ' 8'],
      [' 10', ' 11', ' 12', '-13', '+changed', ' 14', ' 15', ' 16'],
    ]);
  });

  it('shows everything as replaced when comparing takes too long', () => {
    const oldLines = numberedLines(20_000).map((line) => `old ${line}`);
    const newLines = numberedLines(20_000).map((line) => `new ${line}`);

    const lines = new JsLineDiff(1).compare(oldLines, newLines).flatMap((hunk) => hunk.lines);

    expect(textsOf(lines, 'removed')).toEqual(oldLines);
    expect(textsOf(lines, 'added')).toEqual(newLines);
    expect(lines.at(-1)).toEqual({ kind: 'added', newLine: 20_000, text: 'new 20000' });
  });

  it('always turns the old file into the new one', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const oldLines = createRandomLines(seed);
      const newLines = createRandomLines(seed + 1000);
      const hunks = lineDiff.compare(oldLines, newLines);

      expect(applyHunks(oldLines, hunks)).toEqual(newLines);
    }
  });

  it('always points each line at its place in the files', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const oldLines = createRandomLines(seed);
      const newLines = createRandomLines(seed + 1000);
      const hunks = lineDiff.compare(oldLines, newLines);

      for (const line of hunks.flatMap(({ lines }) => lines)) {
        if (line.kind !== 'added') expect(oldLines[line.oldLine - 1]).toBe(line.text);
        if (line.kind !== 'removed') expect(newLines[line.newLine - 1]).toBe(line.text);
      }
    }
  });
});

function textsOf(lines: readonly DiffLine[], kind: DiffLine['kind']): readonly string[] {
  return lines.filter((line) => line.kind === kind).map(({ text }) => text);
}

function createRandomLines(seed: number): readonly string[] {
  let state = seed;

  return Array.from({ length: seed % 30 }, () => {
    state = (state * 16807) % 2147483647;

    return ['a', 'b', 'c', 'd'][state % 4] ?? '';
  });
}
