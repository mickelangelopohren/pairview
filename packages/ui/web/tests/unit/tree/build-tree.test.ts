import { describe, expect, it } from 'vitest';
import { buildTree, sortLikeTree } from '../../../src/tree/build-tree.js';

const files = ['b.ts', 'src/z.ts', 'a.ts', 'src/app/x.ts', 'docs/y.md'].map((path) => ({ path }));

describe('buildTree', () => {
  it('puts each file in its folder', () => {
    const tree = buildTree(files);
    const [docs, src] = tree.folders;

    expect(tree.files).toEqual([{ path: 'a.ts' }, { path: 'b.ts' }]);
    expect(docs).toEqual({ name: 'docs', folders: [], files: [{ path: 'docs/y.md' }] });
    expect(src?.folders).toEqual([{ name: 'app', folders: [], files: [{ path: 'src/app/x.ts' }] }]);
  });
});

describe('sortLikeTree', () => {
  it('lists folders before files, each by name', () => {
    const paths = sortLikeTree(files).map((file) => file.path);

    expect(paths).toEqual(['docs/y.md', 'src/app/x.ts', 'src/z.ts', 'a.ts', 'b.ts']);
  });
});
