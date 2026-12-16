import type { ProjectsResponse, RefsResponse } from '@pairview/shared';

export const PROJECTS = Object.freeze([
  {
    repoId: 'shop-id',
    name: 'shop',
    path: '/projects/shop',
    lastEditedAt: '2026-12-02T10:00:00.000Z',
    hasChanges: false,
  },
  {
    repoId: 'blog-id',
    name: 'blog',
    path: '/projects/blog',
    lastEditedAt: '2026-12-01T10:00:00.000Z',
    hasChanges: false,
  },
] as const) satisfies ProjectsResponse;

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
