import type { ProjectsResponse, RefsResponse } from '@pairview/shared';

export const PROJECTS: ProjectsResponse = Object.freeze([
  { repoId: 'shop-id', name: 'shop', path: '/projects/shop' },
  { repoId: 'blog-id', name: 'blog', path: '/projects/blog' },
]);

export const SHOP_REFS: RefsResponse = Object.freeze({
  localBranches: ['feature/cart', 'main'],
  remoteBranches: ['origin/main'],
  currentBranch: 'feature/cart',
  defaultBase: 'origin/main',
});

export const BLOG_REFS: RefsResponse = Object.freeze({
  localBranches: ['draft', 'trunk'],
  remoteBranches: [],
  currentBranch: 'draft',
  defaultBase: 'trunk',
});

export const EMPTY_REFS: RefsResponse = Object.freeze({
  localBranches: [],
  remoteBranches: [],
  currentBranch: null,
  defaultBase: null,
});
