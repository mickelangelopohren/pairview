import { describe, expect, it } from 'vitest';
import { canPreview } from '../../../src/preview/can-preview.js';

describe('canPreview', () => {
  it.each(['README.md', 'docs/spec.markdown', 'NOTES.MD'])('previews %s', (path) => {
    expect(canPreview(path)).toBe(true);
  });

  it.each(['a.ts', 'page.mdx', 'md', 'docs.md/a.ts'])('does not preview %s', (path) => {
    expect(canPreview(path)).toBe(false);
  });
});
