import type { DiffAST } from '@git-diff-view/react';

// Code as one text node, without colors: what highlight.js gives for plain text.
export function createPlainTree(code: string): DiffAST {
  return { type: 'root', children: [{ type: 'text', value: code }] };
}
