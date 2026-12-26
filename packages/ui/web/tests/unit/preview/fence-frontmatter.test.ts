import { describe, expect, it } from 'vitest';
import { fenceFrontmatter } from '../../../src/preview/fence-frontmatter.js';

describe('fenceFrontmatter', () => {
  it('turns the settings at the start into a code block, line by line', () => {
    const lines = fenceFrontmatter(['---', 'name: a', '---', '# Title']);

    expect(lines).toEqual(['~~~~~~~~yaml', 'name: a', '~~~~~~~~', '# Title']);
  });

  it.each([
    ['a file without settings', ['# Title', '---', 'text', '---']],
    ['settings that never end', ['---', 'name: a']],
    ['two lines in a row', ['---', '---', 'text']],
    ['an empty file', []],
  ])('leaves %s as it is', (_, lines) => {
    expect(fenceFrontmatter(lines)).toEqual(lines);
  });
});
