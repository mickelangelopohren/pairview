import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';

describe('listRefs', () => {
  it('lists the branches of the project', async () => {
    const app = new TestApp();
    const refs = {
      localBranches: ['develop', 'feature/cart'],
      remoteBranches: ['origin/develop'],
      currentBranch: 'feature/cart',
      defaultBase: 'origin/develop',
    };
    app.git.refsByRepo.set('/projects/shop', refs);

    expect(await app.listRefs('/projects/shop')).toEqual({ ok: true, value: refs });
  });

  it('rejects a project that does not exist', async () => {
    expect(await new TestApp().listRefs('/unknown')).toEqual({
      ok: false,
      error: 'repo-not-found',
    });
  });
});
