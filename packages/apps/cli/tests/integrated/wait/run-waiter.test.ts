import { createEndReview, createStartListening, type Listener } from '@pairview/core';
import { SqliteStorage } from '@pairview/storage-sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it, onTestFinished } from 'vitest';
import { runWaiter, type WaiterOptions } from '../../../src/wait/run-waiter.js';
import { WaiterClaim } from '../../../src/wait/waiter-claim.js';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder } from '../../support/helpers/test-project.js';
import { makeWallClockJump } from '../../support/helpers/wall-clock.js';

const POLL_MS = 20;
const LONG_WAIT_MS = 60_000;
const GONE_PID = 2 ** 22 + 1;
const SESSION: Listener = Object.freeze({ sessionId: 'session-1', agentPid: process.pid });

function openStorage(app: TestApp): SqliteStorage {
  const storage = new SqliteStorage(app.databasePath);

  onTestFinished(() => {
    storage.close();
  });

  return storage;
}

async function listen(app: TestApp, reviewId: string, listener = SESSION): Promise<void> {
  const { reviews, listenings } = openStorage(app);
  const clock = { now: () => new Date() };

  await createStartListening({ reviews, listenings, clock })({ reviewId, listener });
}

function waitIn(app: TestApp, changes: Partial<WaiterOptions> = {}) {
  return runWaiter({
    databasePath: app.databasePath,
    waitersFolder: createTempFolder(),
    listener: SESSION,
    limits: { idleMs: LONG_WAIT_MS, pollMs: POLL_MS },
    ...changes,
  });
}

describe('runWaiter', () => {
  it('delivers the round the user sends while it waits', async () => {
    const app = await TestApp.start();
    const loaded = await app.openReview();
    await listen(app, loaded.review.id);
    await app.comment(loaded, 'Rename 2 to two');

    const waiting = waitIn(app);
    await app.send(loaded);

    const outcome = await waiting;
    expect(outcome).toMatchObject({ kind: 'deliver' });
    expect(outcome.kind === 'deliver' && outcome.markdown).toContain('Rename 2 to two');
  });

  it('delivers a sent round, then the approval, then stops listening', async () => {
    const app = await TestApp.start();
    const loaded = await app.openReview();
    await listen(app, loaded.review.id);
    await app.send(loaded);
    await app.callOk('POST', `/reviews/${loaded.review.id}/approve`, {
      message: 'Open the PR',
      allowUnsentComments: false,
    });

    expect(await waitIn(app)).toMatchObject({ kind: 'deliver' });
    expect(await waitIn(app)).toEqual({ kind: 'approved', message: 'Open the PR' });
    expect(await waitIn(app)).toEqual({ kind: 'quit', reason: 'not-listening' });
  });

  it('waits and delivers when the pid of the agent is not known', async () => {
    const app = await TestApp.start();
    const loaded = await app.openReview();
    const listener = { sessionId: 'session-1', agentPid: null };
    await listen(app, loaded.review.id, listener);

    const waiting = waitIn(app, { listener });
    await app.send(loaded);

    expect(await waiting).toMatchObject({ kind: 'deliver' });
  });

  it('quits at once when the session does not listen', async () => {
    const app = await TestApp.start();
    await app.openReview();

    expect(await waitIn(app)).toEqual({ kind: 'quit', reason: 'not-listening' });
  });

  it('quits when the review ends', async () => {
    const app = await TestApp.start();
    const { review } = await app.openReview();
    await listen(app, review.id);
    const waiting = waitIn(app);

    const { reviews, listenings } = openStorage(app);
    const clock = { now: () => new Date() };
    await createEndReview({ reviews, listenings, clock })({
      reviewId: review.id,
      allowUnsentComments: true,
    });

    expect(await waiting).toEqual({ kind: 'quit', reason: 'not-listening' });
  });

  it('quits when another session takes the review over', async () => {
    const app = await TestApp.start();
    const { review } = await app.openReview();
    await listen(app, review.id);
    const waiting = waitIn(app);

    await listen(app, review.id, { sessionId: 'session-2', agentPid: null });

    expect(await waiting).toEqual({ kind: 'quit', reason: 'not-listening' });
  });

  it('quits when a newer waiter of the session starts', async () => {
    const app = await TestApp.start();
    const { review } = await app.openReview();
    await listen(app, review.id);
    const waitersFolder = createTempFolder();
    const key = `agent-${String(process.pid)}`;
    const waiting = waitIn(app, { waitersFolder });
    await expect.poll(() => new WaiterClaim(waitersFolder, key, process.pid).isHeld()).toBe(true);

    new WaiterClaim(waitersFolder, key, process.pid + 1).claim();

    expect(await waiting).toEqual({ kind: 'quit', reason: 'replaced' });
  });

  it('quits when the agent is gone', async () => {
    const app = await TestApp.start();
    const { review } = await app.openReview();
    const listener = { sessionId: 'session-1', agentPid: GONE_PID };
    await listen(app, review.id, listener);

    expect(await waitIn(app, { listener })).toEqual({ kind: 'quit', reason: 'agent-gone' });
  });

  it('stops listening at the idle limit', async () => {
    const app = await TestApp.start();
    const { review } = await app.openReview();
    await listen(app, review.id);

    const outcome = await waitIn(app, { limits: { idleMs: POLL_MS * 3, pollMs: POLL_MS } });

    expect(outcome).toEqual({ kind: 'idle' });
    expect(await openStorage(app).listenings.findActive(SESSION)).toBeNull();
  });

  // The wall clock also jumps when the computer wakes, so time asleep must not count.
  it('keeps waiting when the wall clock jumps ahead', async () => {
    const app = await TestApp.start();
    const loaded = await app.openReview();
    await listen(app, loaded.review.id);
    makeWallClockJump();

    const waiting = waitIn(app);
    await sleep(POLL_MS * 3);
    await app.send(loaded);

    expect(await waiting).toMatchObject({ kind: 'deliver' });
  });

  it('records the pid of the agent for its session', async () => {
    const app = await TestApp.start();
    const { review } = await app.openReview();
    await listen(app, review.id, { sessionId: 'session-1', agentPid: null });

    await waitIn(app, { limits: { idleMs: 0, pollMs: POLL_MS } });

    const listening = await openStorage(app).listenings.findByReview(review.id);
    expect(listening?.agentPid).toBe(process.pid);
  });
});
