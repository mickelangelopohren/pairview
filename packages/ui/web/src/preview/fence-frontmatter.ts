const FRONTMATTER_START = /^---\s*$/;
const FRONTMATTER_END = /^(---|\.\.\.)\s*$/;
// Longer than any fence the settings are likely to hold.
const FENCE = '~~~~~~~~';

// Settings at the start of a file, between --- lines, are not Markdown: they would show as a line
// and a heading. As a code block they stay readable, and every line keeps its number.
export function fenceFrontmatter(lines: readonly string[]): readonly string[] {
  const [firstLine = '', ...otherLines] = lines;

  if (!FRONTMATTER_START.test(firstLine)) return lines;

  const settingsCount = otherLines.findIndex((line) => FRONTMATTER_END.test(line));

  if (settingsCount < 1) return lines;

  const settings = otherLines.slice(0, settingsCount);
  const content = otherLines.slice(settingsCount + 1);

  return [`${FENCE}yaml`, ...settings, FENCE, ...content];
}
