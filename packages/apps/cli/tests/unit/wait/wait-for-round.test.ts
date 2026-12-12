import { fail, succeed, type DeliveredRound, type SentRound } from '@pairview/core';
import { describe, expect, it, vi } from 'vitest';
import {
  waitForRound,
  type WaitDependencies,
  type WaitLimits,
} from '../../../src/wait/wait-for-round.js';

const LIMITS: WaitLimits = Object.freeze({ idleMs: 3000, pollMs: 1000 });
const DELIVERED: DeliveredRound = Object.freeze({
  reviewId: 'review-1',
  round: { id: 'round-2' } as SentRound,
});

// A clock that moves only when the waiter sleeps, so an hour passes in no time.
function createDependencies(changes: Partial<WaitDependencies> = {}): WaitDependencies {
  let time = 0;

  return {
    takeUndeliveredRound: () => Promise.resolve(succeed(null)),
    exportRound: () => Promise.resolve('# Round 2'),
    stopListening: () => Promise.resolve(),
    isAgentAlive: () => true,
    isStillWaiter: () => true,
    now: () => time,
    sleep: (milliseconds) => {
      time += milliseconds;

      return Promise.resolve();
    },
    ...changes,
  };
}

describe('waitForRound', () => {
  it('delivers a round sent while it waits', async () => {
    const takeUndeliveredRound = vi
      .fn<WaitDependencies['takeUndeliveredRound']>()
      .mockResolvedValueOnce(succeed(null))
      .mockResolvedValueOnce(succeed(DELIVERED));
    const exportRound = vi.fn(() => Promise.resolve('# Round 2'));

    const outcome = await waitForRound(
      createDependencies({ takeUndeliveredRound, exportRound }),
      LIMITS,
    );

    expect(outcome).toEqual({ kind: 'deliver', markdown: '# Round 2' });
    expect(exportRound).toHaveBeenCalledExactlyOnceWith(DELIVERED);
  });

  it('stops listening at the idle limit', async () => {
    const stopListening = vi.fn(() => Promise.resolve());

    const outcome = await waitForRound(createDependencies({ stopListening }), LIMITS);

    expect(outcome).toEqual({ kind: 'idle' });
    expect(stopListening).toHaveBeenCalledOnce();
  });

  it('waits the whole idle limit, polling at each step', async () => {
    const takeUndeliveredRound = vi.fn(() => Promise.resolve(succeed(null)));

    await waitForRound(createDependencies({ takeUndeliveredRound }), LIMITS);

    expect(takeUndeliveredRound).toHaveBeenCalledTimes(4);
  });

  it.each(['not-listening', 'review-ended', 'review-not-found'] as const)(
    'quits when the session can no longer wait: %s',
    async (error) => {
      const takeUndeliveredRound = () => Promise.resolve(fail(error));

      const outcome = await waitForRound(createDependencies({ takeUndeliveredRound }), LIMITS);

      expect(outcome).toEqual({ kind: 'quit', reason: error });
    },
  );

  it('quits when a newer waiter took over', async () => {
    const isStillWaiter = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);

    const outcome = await waitForRound(createDependencies({ isStillWaiter }), LIMITS);

    expect(outcome).toEqual({ kind: 'quit', reason: 'replaced' });
  });

  it('quits when the agent is gone', async () => {
    const outcome = await waitForRound(createDependencies({ isAgentAlive: () => false }), LIMITS);

    expect(outcome).toEqual({ kind: 'quit', reason: 'agent-gone' });
  });
});
