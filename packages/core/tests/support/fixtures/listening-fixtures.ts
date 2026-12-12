import type { Listener, Listening } from '../../../src/index.js';

export const LISTENED_AT = new Date('2026-01-01T10:30:00Z');
export const STOPPED_AT = new Date('2026-01-01T10:40:00Z');
export const CLAUDE_PID = 4242;

export const SESSION: Listener = Object.freeze({ sessionId: 'session-1', claudePid: null });
export const OTHER_SESSION: Listener = Object.freeze({ sessionId: 'session-2', claudePid: null });

export function aListening(overrides: Partial<Listening> = {}): Listening {
  return {
    reviewId: 'review-1',
    sessionId: SESSION.sessionId,
    claudePid: null,
    startedAt: LISTENED_AT,
    stoppedAt: null,
    deliveredRoundIds: [],
    ...overrides,
  };
}
