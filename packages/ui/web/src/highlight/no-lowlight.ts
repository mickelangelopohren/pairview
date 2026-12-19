import type { DiffAST } from '@git-diff-view/react';
import { createPlainTree } from './plain-tree.js';

// Stands in for the lowlight package, which git-diff-view loads with all of highlight.js, half the
// page's script. git-diff-view only uses it for a language our highlighter does not know, and ours
// knows every language the page asks for, plain text included. Should it still be asked, it shows
// the code without colors.
export interface PlainLowlight {
  register(): void;
  registered(): boolean;
  highlight(language: string, code: string): DiffAST;
  highlightAuto(code: string): DiffAST;
}

export const all = Object.freeze({});

export function createLowlight(): PlainLowlight {
  return {
    register: () => undefined,
    registered: () => false,
    highlight: (_language, code) => createPlainTree(code),
    highlightAuto: (code) => createPlainTree(code),
  };
}
