import type { ChangeSettingsBody } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { ClientError } from '../../../src/client/client-error.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { ReviewSession, type LoadedReview } from '../../../src/review/review-session.js';
import { createFakeClient, loadReview } from '../../support/fakes/fake-review-client.js';
import {
  createEndedReview,
  createFile,
  createReview,
  createSentReview,
} from '../../support/fixtures/review-fixtures.js';

const TARGET = Object.freeze({ repoId: 'repo', baseRef: 'main', headRef: 'feature' });
const COMMENT = Object.freeze({
  path: 'a.ts',
  side: 'new',
  line: 2,
  codeLines: ['two'],
  body: 'Why?',
});

const refuse = (): Promise<never> => Promise.reject(new ClientError('Refused.'));

function createSession(client: ReviewClient, saved: Record<string, string> = {}): ReviewSession {
  const entries = new Map(Object.entries(saved));

  return new ReviewSession(client, {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => void entries.set(key, value),
  });
}

async function openSession(client: ReviewClient): Promise<ReviewSession> {
  const session = createSession(client);
  await session.open(TARGET);

  return session;
}

function getLoaded(session: ReviewSession): LoadedReview {
  const { loaded } = session.getState();

  if (loaded === null) throw new Error('The review did not open');

  return loaded;
}

describe('ReviewSession', () => {
  it('compares everything in the first round', async () => {
    const session = await openSession(createFakeClient());

    expect(getLoaded(session)).toMatchObject({ snapshotId: 'snapshot-1', comparison: 'full' });
  });

  it('sends the backend only what identifies the review', async () => {
    const openReview = vi.fn(() => Promise.resolve(loadReview(createReview())));
    const client = createFakeClient({ openReview });
    const target = { ...TARGET, projectName: 'demo' };

    await createSession(client).open(target);

    expect(openReview).toHaveBeenCalledWith(TARGET);
  });

  it('compares with the last round after one was sent', async () => {
    const response = loadReview(createSentReview());
    const session = await openSession(
      createFakeClient({ openReview: () => Promise.resolve(response) }),
    );

    expect(getLoaded(session).comparison).toBe('round');
  });

  it('remembers the chosen comparison', async () => {
    const response = loadReview(createSentReview());
    const client = createFakeClient({ refreshReview: () => Promise.resolve(response) });
    const session = await openSession(client);

    await session.compare('full');
    await session.refresh();

    expect(getLoaded(session).comparison).toBe('full');
  });

  it('shows the files in the order of the tree', async () => {
    const files = [createFile({ path: 'a.ts' }), createFile({ path: 'src/b.ts' })];
    const session = await openSession(
      createFakeClient({ getChangedFiles: () => Promise.resolve(files) }),
    );

    expect(getLoaded(session).files.map((file) => file.path)).toEqual(['src/b.ts', 'a.ts']);
  });

  it('reports why the review could not open', async () => {
    const session = await openSession(createFakeClient({ openReview: refuse }));

    expect(session.getState()).toMatchObject({ loaded: null, error: 'Refused.', busy: false });
  });

  it('marks a file as viewed with the content that was seen', async () => {
    const setViewed = vi.fn(() => Promise.resolve(createReview()));
    const client = createFakeClient({ setViewed });
    const session = await openSession(client);

    await session.setViewed(createFile(), true);

    const body = { viewed: true, path: 'a.ts', contentHash: 'hash' };
    expect(setViewed).toHaveBeenCalledWith('review-1', body);
    expect(getLoaded(session).files[0]?.viewed).toBe(true);
  });

  it('takes the viewed mark back when it could not be saved', async () => {
    const session = await openSession(createFakeClient({ setViewed: refuse }));

    await session.setViewed(createFile(), true);

    expect(getLoaded(session).files[0]?.viewed).toBe(false);
    expect(session.getState().error).toBe('Refused.');
  });

  it('adds comments to the open round', async () => {
    const addComment = vi.fn(() => Promise.resolve(createReview()));
    const client = createFakeClient({ addComment });
    const session = await openSession(client);

    const added = await session.addComment({ ...COMMENT, side: 'new', codeLines: ['two'] });

    expect(added).toBe(true);
    expect(addComment).toHaveBeenCalledWith('review-1', { ...COMMENT, roundId: 'round-1' });
  });

  it('says when a comment was not added, so that its text is kept', async () => {
    const session = await openSession(createFakeClient({ addComment: refuse }));

    const added = await session.addComment({ ...COMMENT, side: 'new', codeLines: ['two'] });

    expect(added).toBe(false);
  });

  it('sends the round with the snapshot on screen, then shows the next round', async () => {
    const response = loadReview(createSentReview());
    const sendReview = vi.fn(() => Promise.resolve(createReview()));
    const client = createFakeClient({ sendReview, refreshReview: () => Promise.resolve(response) });
    const session = await openSession(client);

    await session.send();

    const round = { roundId: 'round-1', snapshotId: 'snapshot-1' };
    expect(sendReview).toHaveBeenCalledWith('review-1', round);
    expect(getLoaded(session).review.openRound.number).toBe(2);
  });

  it('copies the text for the agent', async () => {
    const session = await openSession(createFakeClient());
    const copy = vi.fn(() => Promise.resolve());

    await session.copyForAgent(copy);

    expect(copy).toHaveBeenCalledWith('# Review round 1');
  });

  it('tells its listeners until they leave', async () => {
    const session = await openSession(createFakeClient());
    const listener = vi.fn();
    const leave = session.subscribe(listener);

    session.dismissError();
    leave();
    session.dismissError();

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps the review on screen when a refresh fails', async () => {
    const session = await openSession(createFakeClient({ refreshReview: refuse }));

    await session.refresh();

    expect(getLoaded(session).review).toEqual(createReview());
  });

  it('reads when to ask before ending a review', async () => {
    const endingSettings = { askBeforeEnding: false, askBeforeEndingWithUnsentComments: true };
    const getSettings = () => Promise.resolve(endingSettings);
    const session = await openSession(createFakeClient({ getSettings }));

    expect(session.getState().endingSettings).toEqual(endingSettings);
  });

  it('ends the review and keeps it on screen', async () => {
    const endReview = vi.fn(() => Promise.resolve(createEndedReview()));
    const session = await openSession(createFakeClient({ endReview }));

    await expect(session.end(false)).resolves.toBe(true);

    expect(getLoaded(session).review.status).toBe('ended');
    expect(endReview).toHaveBeenCalledExactlyOnceWith('review-1', { allowUnsentComments: false });
  });

  it('reads that Pairview is closing once the review ended', async () => {
    const getStatus = () => Promise.resolve({ closing: true });
    const session = await openSession(createFakeClient({ getStatus }));

    await session.end(true);

    expect(session.getState().closing).toBe(true);
  });

  it('is not closing when Pairview keeps running', async () => {
    const session = await openSession(createFakeClient());

    await session.end(true);

    expect(session.getState().closing).toBe(false);
  });

  it('ends the review without a closing message when the status cannot be read', async () => {
    const session = await openSession(createFakeClient({ getStatus: refuse }));

    await expect(session.end(true)).resolves.toBe(true);

    expect(session.getState()).toMatchObject({ closing: false, error: null });
    expect(getLoaded(session).review.status).toBe('ended');
  });

  it('keeps the review open when ending it fails', async () => {
    const session = await openSession(createFakeClient({ endReview: refuse }));

    await expect(session.end(true)).resolves.toBe(false);

    expect(getLoaded(session).review.status).toBe('active');
    expect(session.getState().error).toBe('Refused.');
  });

  it('changes when to ask before ending a review', async () => {
    const answer = { askBeforeEnding: false, askBeforeEndingWithUnsentComments: true };
    const changeSettings = vi.fn((changes: ChangeSettingsBody) =>
      Promise.resolve({ ...answer, ...changes }),
    );
    const session = await openSession(createFakeClient({ changeSettings }));

    await session.changeEndingSettings({ askBeforeEnding: false });

    expect(session.getState().endingSettings).toEqual(answer);
    expect(changeSettings).toHaveBeenCalledExactlyOnceWith({ askBeforeEnding: false });
  });
});
