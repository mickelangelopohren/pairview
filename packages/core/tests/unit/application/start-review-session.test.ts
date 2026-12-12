import { describe, expect, it } from 'vitest';
import type { ProjectRefs } from '../../../src/index.js';
import { SESSION } from '../../support/fixtures/listening-fixtures.js';
import { expectSuccess, STARTED_AT, TARGET } from '../../support/fixtures/review-fixtures.js';
import { appWithSentReview } from '../../support/helpers/listening-app.js';
import { TestApp } from '../../support/helpers/test-app.js';

const REFS: ProjectRefs = Object.freeze({
  localBranches: ['develop', 'feature/cart'],
  remoteBranches: ['origin/develop'],
  currentBranch: 'feature/cart',
  defaultBase: 'origin/develop',
});

const GIVEN_REFS = Object.freeze({
  repoPath: TARGET.repoPath,
  baseRef: TARGET.baseRef,
  headRef: TARGET.headRef,
  listener: SESSION,
});

const NO_REFS = Object.freeze({ ...GIVEN_REFS, baseRef: null, headRef: null });

function appWithRefs(refs: Partial<ProjectRefs> = {}): TestApp {
  const app = new TestApp();
  app.git.refsByRepo.set(TARGET.repoPath, { ...REFS, ...refs });

  return app;
}

describe('startReviewSession', () => {
  it('opens a review of the given branches and makes the session listen to it', async () => {
    const app = new TestApp();

    const { review, listening } = expectSuccess(await app.startReviewSession(GIVEN_REFS));

    expect(review).toMatchObject({ ...TARGET, status: 'active' });
    expect(listening).toMatchObject({
      reviewId: review.id,
      sessionId: SESSION.sessionId,
      startedAt: STARTED_AT,
      stoppedAt: null,
    });
    expect(app.listenings.all).toEqual([listening]);
  });

  it('compares the current branch with the default base when no branch is given', async () => {
    const app = appWithRefs();

    const { review } = expectSuccess(await app.startReviewSession(NO_REFS));

    expect(review).toMatchObject({ baseRef: 'origin/develop', headRef: 'feature/cart' });
  });

  it('keeps a given branch and fills in only the other one', async () => {
    const app = appWithRefs();

    const { review } = expectSuccess(
      await app.startReviewSession({ ...NO_REFS, baseRef: 'develop' }),
    );

    expect(review).toMatchObject({ baseRef: 'develop', headRef: 'feature/cart' });
  });

  it('continues the active review of the branches, without replaying its sent rounds', async () => {
    const { app, review } = await appWithSentReview();

    const session = expectSuccess(await app.startReviewSession(GIVEN_REFS));

    expect(session.review.id).toBe(review.id);
    expect(session.listening.deliveredRoundIds).toEqual(['round-1']);
  });

  it('fails when the project has no default base and none is given', async () => {
    const app = appWithRefs({ defaultBase: null });

    expect(await app.startReviewSession(NO_REFS)).toEqual({ ok: false, error: 'no-base-ref' });
    expect(app.reviews.all).toEqual([]);
  });

  it('fails when the project is on no branch and no head is given', async () => {
    const app = appWithRefs({ currentBranch: null });

    expect(await app.startReviewSession(NO_REFS)).toEqual({ ok: false, error: 'no-head-ref' });
  });

  it('fails when the folder is not a project', async () => {
    const app = new TestApp();

    expect(await app.startReviewSession(NO_REFS)).toEqual({ ok: false, error: 'repo-not-found' });
  });

  it('stores nothing when the branches cannot be compared', async () => {
    const app = new TestApp();
    app.git.willFailWith('head-ref-not-found');

    const result = await app.startReviewSession(GIVEN_REFS);

    expect(result).toEqual({ ok: false, error: 'head-ref-not-found' });
    expect(app.reviews.all).toEqual([]);
    expect(app.listenings.all).toEqual([]);
  });
});
