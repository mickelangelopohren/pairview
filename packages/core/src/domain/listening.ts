import { fail, succeed, type Result } from './result.js';
import type { Review } from './review.js';
import type { SentRound } from './round.js';

// A Claude Code session, as the start tool and the Stop hook know it. `/clear` gives the session
// a new id but keeps the Claude process, so either one identifies the listener.
export interface Listener {
  readonly sessionId: string;
  readonly claudePid: number | null;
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
    claudePid: listener.claudePid,
    startedAt,
    stoppedAt: null,
    deliveredRoundIds: previous?.deliveredRoundIds ?? listAlreadySent(review),
  };
}

export function stopListening(listening: Listening, stoppedAt: Date): Listening {
  if (!isActive(listening)) return listening;

  return { ...listening, stoppedAt };
}

// The start tool cannot always know Claude's pid, but the Stop hook can, while the session id
// still matches.
export function recordClaudePid(listening: Listening, listener: Listener): Listening {
  const isSameSession = listening.sessionId === listener.sessionId;

  if (!isSameSession || listener.claudePid === null) return listening;

  return { ...listening, claudePid: listener.claudePid };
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

export function isActive(listening: Listening): boolean {
  return listening.stoppedAt === null;
}

export function isListenedBy(listening: Listening, listener: Listener): boolean {
  if (!isActive(listening)) return false;

  if (listening.sessionId === listener.sessionId) return true;

  return listener.claudePid !== null && listening.claudePid === listener.claudePid;
}

// Rounds sent before a review was first listened to were already handled without Pairview's help.
function listAlreadySent(review: Review): readonly string[] {
  return review.sentRounds.map((round) => round.id);
}
