import { describe, expect, it } from 'vitest';
import { formatHunks, formatWholeFile } from '../../../src/file/unified-text.js';
import { createDiff } from '../../support/fixtures/review-fixtures.js';

describe('formatHunks', () => {
  it('writes the changes as git does', () => {
    const text = formatHunks('a.ts', createDiff().hunks);

    expect(text).toBe('--- a/a.ts\n+++ b/a.ts\n@@ -1,3 +1,3 @@\n one\n-old two\n+two\n three\n');
  });

  it('starts at line 0 on the side that has no lines', () => {
    const text = formatHunks('a.ts', [{ lines: [{ kind: 'added', newLine: 1, text: 'x' }] }]);

    expect(text).toContain('@@ -0,0 +1,1 @@\n+x');
  });
});

describe('formatWholeFile', () => {
  it('shows every line as unchanged', () => {
    const text = formatWholeFile('a.ts', ['one', '', 'two']);

    expect(text).toBe('--- a/a.ts\n+++ b/a.ts\n@@ -1,3 +1,3 @@\n one\n \n two\n');
  });
});
