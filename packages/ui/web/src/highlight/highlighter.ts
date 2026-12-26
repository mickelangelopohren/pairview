import { processAST, type DiffAST, type DiffFileHighlighter } from '@git-diff-view/react';
import { createHighlighterCore, type HighlighterCore, type ThemedToken } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import githubDark from 'shiki/themes/github-dark-default.mjs';
import githubDimmed from 'shiki/themes/github-dark-dimmed.mjs';
import githubLight from 'shiki/themes/github-light-default.mjs';
import { LANGUAGE_LOADERS, PLAIN_TEXT } from './languages.js';
import { createPlainTree } from './plain-tree.js';

export interface CodePart {
  readonly text: string;
  // The part's color in each theme, as CSS variables.
  readonly style: Readonly<Record<string, string>>;
}

export interface ColoredCode {
  readonly code: string;
  readonly language: string;
  readonly parts: readonly CodePart[];
}

// Each theme's colors go in CSS variables with these names, so changing themes needs no new work.
const THEMES = Object.freeze({ dark: githubDark, dimmed: githubDimmed, light: githubLight });
const CSS_VARIABLE_PREFIX = '--diff-view-';
const COLOR_OPTIONS = Object.freeze({
  themes: THEMES,
  cssVariablePrefix: CSS_VARIABLE_PREFIX,
  defaultColor: false,
} as const);
const MAX_HIGHLIGHTED_LINES = 10_000;
const LINE_BREAK: CodePart = Object.freeze({ text: '\n', style: Object.freeze({}) });

let loadingShiki: Promise<HighlighterCore> | null = null;

export async function loadHighlighter(language: string): Promise<DiffFileHighlighter> {
  const shiki = await loadShiki(language);

  return adaptShiki(shiki);
}

// For code shown outside git-diff-view.
export async function colorCode(code: string, language: string): Promise<ColoredCode> {
  if (language === PLAIN_TEXT) return { code, language, parts: [{ text: code, style: {} }] };

  const shiki = await loadShiki(language);
  const { tokens: lines } = shiki.codeToTokens(code, { lang: language, ...COLOR_OPTIONS });
  const partsWithLastBreak = lines.flatMap((line) => [...line.map(createPart), LINE_BREAK]);
  const parts = partsWithLastBreak.slice(0, -1);

  return { code, language, parts };
}

function createPart({ content, htmlStyle = {} }: ThemedToken): CodePart {
  return { text: content, style: htmlStyle };
}

async function loadShiki(language: string): Promise<HighlighterCore> {
  loadingShiki ??= createShiki();
  const shiki = await loadingShiki;
  const loadLanguage = LANGUAGE_LOADERS[language];

  if (loadLanguage !== undefined) await shiki.loadLanguage(loadLanguage);

  return shiki;
}

function createShiki(): Promise<HighlighterCore> {
  return createHighlighterCore({
    themes: Object.values(THEMES),
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
}

function adaptShiki(shiki: HighlighterCore): DiffFileHighlighter {
  return {
    name: 'github',
    type: 'class',
    maxLineToIgnoreSyntax: MAX_HIGHLIGHTED_LINES,
    setMaxLineToIgnoreSyntax: () => undefined,
    ignoreSyntaxHighlightList: [],
    setIgnoreSyntaxHighlightList: () => undefined,
    // Saying it knows plain text keeps git-diff-view from falling back to highlight.js.
    hasRegisteredCurrentLang: (language) =>
      language === PLAIN_TEXT || shiki.getLoadedLanguages().includes(language),
    getAST: (code: string, _fileName?: string, language = '') =>
      language === PLAIN_TEXT ? createPlainTree(code) : highlight(shiki, code, language),
    processAST,
  };
}

function highlight(shiki: HighlighterCore, code: string, language: string): DiffAST {
  return shiki.codeToHast(code, {
    lang: language,
    ...COLOR_OPTIONS,
    mergeWhitespaces: false,
  });
}
