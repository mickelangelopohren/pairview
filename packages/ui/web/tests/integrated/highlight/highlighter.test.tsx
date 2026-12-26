import { describe, expect, it } from 'vitest';
import { colorCode, loadHighlighter } from '../../../src/highlight/highlighter.js';
import { PLAIN_TEXT } from '../../../src/highlight/languages.js';

const THEME_VARIABLES = Object.freeze([
  '--diff-view-dark',
  '--diff-view-dimmed',
  '--diff-view-light',
]);

function findStyles(node: unknown): readonly string[] {
  if (typeof node !== 'object' || node === null) return [];

  const properties: unknown = Reflect.get(node, 'properties');
  const children: unknown = Reflect.get(node, 'children');
  const hasProperties = typeof properties === 'object' && properties !== null;
  const style: unknown = hasProperties ? Reflect.get(properties, 'style') : undefined;
  const ownStyles = typeof style === 'string' ? [style] : [];
  const childStyles = Array.isArray(children) ? children.flatMap(findStyles) : [];

  return [...ownStyles, ...childStyles];
}

describe('loadHighlighter', () => {
  it('loads the language it is asked for', async () => {
    const highlighter = await loadHighlighter('typescript');

    expect(highlighter.hasRegisteredCurrentLang('typescript')).toBe(true);
  });

  it('loads no other language', async () => {
    const highlighter = await loadHighlighter('typescript');

    expect(highlighter.hasRegisteredCurrentLang('python')).toBe(false);
  });

  it('colors code for every theme at once', async () => {
    const highlighter = await loadHighlighter('typescript');

    const tree = highlighter.getAST('const x = 1;', 'a.ts', 'typescript');
    const styles = findStyles(tree);

    expect(styles).not.toHaveLength(0);
    for (const style of styles.filter((text) => text !== '')) {
      for (const variable of THEME_VARIABLES) expect(style).toContain(variable);
    }
  });

  it('knows plain text, so git-diff-view does not fall back to highlight.js', async () => {
    const highlighter = await loadHighlighter(PLAIN_TEXT);

    expect(highlighter.hasRegisteredCurrentLang(PLAIN_TEXT)).toBe(true);
  });

  it('shows plain text without colors', async () => {
    const highlighter = await loadHighlighter(PLAIN_TEXT);

    const tree = highlighter.getAST('just words', 'notes.txt', PLAIN_TEXT);

    expect(tree).toEqual({ type: 'root', children: [{ type: 'text', value: 'just words' }] });
  });
});

describe('colorCode', () => {
  const CODE = 'const x = 1;\n\nconst y = 2;';

  it('colors code for every theme at once', async () => {
    const { lines } = await colorCode(CODE, 'typescript');
    const keyword = lines.flat().find(({ text }) => text === 'const');

    expect(Object.keys(keyword?.style ?? {})).toEqual(expect.arrayContaining([...THEME_VARIABLES]));
  });

  it('keeps every line as it is', async () => {
    const { lines } = await colorCode(CODE, 'typescript');
    const texts = lines.map((parts) => parts.map(({ text }) => text).join(''));

    expect(texts).toEqual(['const x = 1;', '', 'const y = 2;']);
  });
});
