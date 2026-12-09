import { describe, expect, it } from 'vitest';
import { findLineChanges } from '../../../src/code/changed-lines.js';
import { createDiff } from '../../support/fixtures/review-fixtures.js';

describe('findLineChanges', () => {
  it('counts a replaced line as changed', () => {
    const changes = findLineChanges(createDiff().hunks);

    expect([...changes]).toEqual([[2, 'changed']]);
  });

  it('counts a new line as added', () => {
    const changes = findLineChanges([{ lines: [{ kind: 'added', newLine: 5, text: 'x' }] }]);

    expect([...changes]).toEqual([[5, 'added']]);
  });
});
