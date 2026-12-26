import { describe, expect, it } from 'vitest';
import { canPreview, isImage } from '../../../src/preview/can-preview.js';

describe('canPreview', () => {
  it.each(['README.md', 'docs/spec.markdown', 'NOTES.MD', 'logo.svg'])('previews %s', (path) => {
    expect(canPreview(path)).toBe(true);
  });

  it.each(['a.ts', 'page.mdx', 'md', 'docs.md/a.ts', 'logo.png'])('does not preview %s', (path) => {
    expect(canPreview(path)).toBe(false);
  });
});

describe('isImage', () => {
  it.each(['logo.png', 'docs/PHOTO.JPG', 'icon.svg'])('knows %s', (path) => {
    expect(isImage(path)).toBe(true);
  });

  it.each(['png', 'logo.png/a.ts', 'photo.psd', 'a.constructor'])('refuses %s', (path) => {
    expect(isImage(path)).toBe(false);
  });
});
