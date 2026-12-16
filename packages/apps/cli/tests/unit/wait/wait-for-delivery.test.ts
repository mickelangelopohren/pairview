import { fail, succeed, type DeliveredRound, type SentRound } from '@pairview/core';
import { describe, expect, it, vi } from 'vitest';
import {
  waitForDelivery,
  type WaitDependencies,
  type WaitLimits,
} from '../../../src/wait/wait-for-delivery.js';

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
    takeApproval: () => Promise.resolve(succeed(null)),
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

describe('waitForDelivery', () => {
  it('delivers a round sent while it waits', async () => {
    const takeUndeliveredRound = vi
      .fn<WaitDependencies['takeUndeliveredRound']>()
      .mockResolvedValueOnce(succeed(null))
      .mockResolvedValueOnce(succeed(DELIVERED));
    const exportRound = vi.fn(() => Promise.resolve('# Round 2'));

    const outcome = await waitForDelivery(
      createDependencies({ takeUndeliveredRound, exportRound }),
      LIMITS,
    );

    expect(outcome).toEqual({ kind: 'deliver', markdown: '# Round 2' });
    expect(exportRound).toHaveBeenCalledExactlyOnceWith(DELIVERED);
  });

  it('delivers an approval made while it waits', async () => {
    const takeApproval = vi
      .fn<WaitDependencies['takeApproval']>()
      .mockResolvedValueOnce(succeed(null))
      .mockResolvedValueOnce(succeed({ message: 'Open the PR' }));

    const outcome = await waitForDelivery(createDependencies({ takeApproval }), LIMITS);

    expect(outcome).toEqual({ kind: 'approved', message: 'Open the PR' });
  });

  it('quits when the approval can no longer be taken', async () => {
    const takeApproval = () => Promise.resolve(fail('not-listening' as const));

    const outcome = await waitForDelivery(createDependencies({ takeApproval }), LIMITS);

    expect(outcome).toEqual({ kind: 'quit', reason: 'not-listening' });
  });

  it('stops listening at the idle limit', async () => {
    const stopListening = vi.fn(() => Promise.resolve());

    const outcome = await waitForDelivery(createDependencies({ stopListening }), LIMITS);

    expect(outcome).toEqual({ kind: 'idle' });
    expect(stopListening).toHaveBeenCalledOnce();
  });

  it('waits the whole idle limit, polling at each step', async () => {
    const takeUndeliveredRound = vi.fn(() => Promise.resolve(succeed(null)));

    await waitForDelivery(createDependencies({ takeUndeliveredRound }), LIMITS);

    expect(takeUndeliveredRound).toHaveBeenCalledTimes(4);
  });

  it.each(['not-listening', 'review-ended', 'review-not-found'] as const)(
    'quits when the session can no longer wait: %s',
    async (error) => {
      const takeUndeliveredRound = () => Promise.resolve(fail(error));

      const outcome = await waitForDelivery(createDependencies({ takeUndeliveredRound }), LIMITS);

      expect(outcome).toEqual({ kind: 'quit', reason: error });
    },
  );

  it('quits when a newer waiter took over', async () => {
    const isStillWaiter = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);

    const outcome = await waitForDelivery(createDependencies({ isStillWaiter }), LIMITS);

    expect(outcome).toEqual({ kind: 'quit', reason: 'replaced' });
  });

  it('quits when the agent is gone', async () => {
    const outcome = await waitForDelivery(
      createDependencies({ isAgentAlive: () => false }),
      LIMITS,
    );

    expect(outcome).toEqual({ kind: 'quit', reason: 'agent-gone' });
  });
});
