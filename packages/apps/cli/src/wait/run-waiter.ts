import {
  createExportForAgent,
  createRecordAgentPid,
  createStopListening,
  createTakeApproval,
  createTakeUndeliveredRound,
  type DeliveredRound,
  type Listener,
} from '@pairview/core';
import { SqliteStorage } from '@pairview/storage-sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { isProcessRunning } from '../process-running.js';
import { WaiterClaim } from './waiter-claim.js';
import {
  waitForDelivery,
  type WaitDependencies,
  type WaitLimits,
  type WaitOutcome,
} from './wait-for-delivery.js';

export interface WaiterOptions {
  readonly databasePath: string;
  readonly waitersFolder: string;
  readonly listener: Listener;
  readonly limits: WaitLimits;
}

// Shares the database with the web app, which sends the rounds and the approval.
export async function runWaiter(options: WaiterOptions): Promise<WaitOutcome> {
  const storage = new SqliteStorage(options.databasePath);

  try {
    return await waitWithStorage(storage, options);
  } finally {
    storage.close();
  }
}

async function waitWithStorage(
  storage: SqliteStorage,
  { waitersFolder, listener, limits }: WaiterOptions,
): Promise<WaitOutcome> {
  const { reviews, listenings } = storage;
  const clock = { now: () => new Date() };
  const recordAgentPid = createRecordAgentPid({ listenings });
  await recordAgentPid(listener);

  const claim = new WaiterClaim(waitersFolder, findClaimKey(listener), process.pid);
  const takeUndeliveredRound = createTakeUndeliveredRound({ reviews, listenings });
  const takeApproval = createTakeApproval({ reviews, listenings, clock });
  const exportForAgent = createExportForAgent({ reviews });
  const stopListening = createStopListening({ listenings, clock });

  async function exportRound({ reviewId, round }: DeliveredRound): Promise<string> {
    const exported = await exportForAgent({ reviewId, roundId: round.id });

    if (!exported.ok) throw new Error(`The sent round could not be read: ${exported.error}`);

    return exported.value;
  }

  async function stopListeningForIdleness(): Promise<void> {
    await stopListening(listener);
  }

  const dependencies: WaitDependencies = {
    takeUndeliveredRound: () => takeUndeliveredRound(listener),
    takeApproval: () => takeApproval(listener),
    exportRound,
    stopListening: stopListeningForIdleness,
    isAgentAlive: () => isAlive(listener.agentPid),
    isStillWaiter: () => claim.isHeld(),
    // Not Date.now(): it also counts the time the computer sleeps, and can jump ahead.
    now: () => performance.now(),
    sleep,
  };

  claim.claim();

  try {
    return await waitForDelivery(dependencies, limits);
  } finally {
    claim.release();
  }
}

// The agent's process outlives a change of session id, so it is the better key when known.
function findClaimKey({ sessionId, agentPid }: Listener): string {
  return agentPid === null ? `session-${sessionId}` : `agent-${String(agentPid)}`;
}

// Without a pid there is nothing to watch; the idle limit still ends the wait.
function isAlive(pid: number | null): boolean {
  if (pid === null) return true;

  return isProcessRunning(pid);
}
