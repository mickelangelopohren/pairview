import { fail, succeed, type Result } from './result.js';
import type { Review } from './review.js';
import type { SentRound } from './round.js';

// An agent session. Some agents give a session a new id while the same agent process goes on, so
// either the id or the agent's pid identifies the listener.
export interface Listener {
  readonly sessionId: string;
  readonly agentPid: number | null;
}

// One session waits for the rounds sent in one review. A review keeps its listening after it
// stops, so that a session that reconnects still gets the rounds sent while nobody listened.
export interface Listening extends Listener {
  readonly reviewId: string;
  readonly startedAt: Date;
  readonly stoppedAt: Date | null;
  readonly deliveredRoundIds: readonly string[];
}

export type NotListening = 'not-listening';
export type AlreadyDelivered = 'already-delivered';

export function startListening(
  review: Review,
  previous: Listening | null,
  listener: Listener,
  startedAt: Date,
): Listening {
  return {
    reviewId: review.id,
    sessionId: listener.sessionId,
    agentPid: listener.agentPid,
    startedAt,
    stoppedAt: null,
    deliveredRoundIds: previous?.deliveredRoundIds ?? listAlreadySent(review),
  };
}

export function stopListening(listening: Listening, stoppedAt: Date): Listening {
  if (!isActive(listening)) return listening;

  return { ...listening, stoppedAt };
}

// What starts the listening may not know the agent's pid; something the agent runs later can
// record it, while the session id still matches.
export function recordAgentPid(listening: Listening, listener: Listener): Listening {
  const isSameSession = listening.sessionId === listener.sessionId;

  if (!isSameSession || listener.agentPid === null) return listening;

  return { ...listening, agentPid: listener.agentPid };
}

export function findUndeliveredRound(listening: Listening, review: Review): SentRound | null {
  const isUndelivered = (round: SentRound): boolean =>
    !listening.deliveredRoundIds.includes(round.id);

  return review.sentRounds.find(isUndelivered) ?? null;
}

// Two waiters may find the same round; only the first one delivers it.
export function deliverRound(
  listening: Listening,
  round: SentRound,
): Result<Listening, AlreadyDelivered> {
  if (listening.deliveredRoundIds.includes(round.id)) return fail('already-delivered');

  return succeed({ ...listening, deliveredRoundIds: [...listening.deliveredRoundIds, round.id] });
}

// Nothing comes after an approval, so delivering it stops the listening. That also means only one
// waiter delivers it.
export function deliverApproval(
  listening: Listening,
  deliveredAt: Date,
): Result<Listening, AlreadyDelivered> {
  if (!isActive(listening)) return fail('already-delivered');

  return succeed(stopListening(listening, deliveredAt));
}

export function isActive(listening: Listening): boolean {
  return listening.stoppedAt === null;
}

export function isListenedBy(listening: Listening, listener: Listener): boolean {
  if (!isActive(listening)) return false;

  if (listening.sessionId === listener.sessionId) return true;

  return listener.agentPid !== null && listening.agentPid === listener.agentPid;
}

// Rounds sent before a review was first listened to were already handled without Pairview's help.
function listAlreadySent(review: Review): readonly string[] {
  return review.sentRounds.map((round) => round.id);
}
