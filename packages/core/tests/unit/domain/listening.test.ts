import { describe, expect, it } from 'vitest';
import {
  deliverRound,
  findUndeliveredRound,
  isListenedBy,
  recordAgentPid,
  startListening,
  stopListening,
} from '../../../src/domain/listening.js';
import {
  aListening,
  AGENT_PID,
  LISTENED_AT,
  OTHER_SESSION,
  SESSION,
  STOPPED_AT,
} from '../../support/fixtures/listening-fixtures.js';
import { aReview, expectSuccess, sent } from '../../support/fixtures/review-fixtures.js';

const SECOND_ROUND = Object.freeze({
  roundId: 'round-2',
  nextRoundId: 'round-3',
  snapshotId: 'snapshot-2',
});

describe('startListening', () => {
  it('counts the rounds sent before the first listening as delivered', () => {
    const listening = startListening(sent(aReview()), null, SESSION, LISTENED_AT);

    expect(listening).toEqual({
      reviewId: 'review-1',
      sessionId: 'session-1',
      agentPid: null,
      startedAt: LISTENED_AT,
      stoppedAt: null,
      deliveredRoundIds: ['round-1'],
    });
  });

  it('keeps what was delivered when a session takes the review over', () => {
    const previous = aListening({ stoppedAt: STOPPED_AT, deliveredRoundIds: [] });

    const listening = startListening(sent(aReview()), previous, OTHER_SESSION, LISTENED_AT);

    expect(listening).toMatchObject({ sessionId: 'session-2', deliveredRoundIds: [] });
  });
});

describe('stopListening', () => {
  it('records when the listening stopped', () => {
    expect(stopListening(aListening(), STOPPED_AT).stoppedAt).toBe(STOPPED_AT);
  });

  it('keeps the first stop time', () => {
    const stopped = aListening({ stoppedAt: LISTENED_AT });

    expect(stopListening(stopped, STOPPED_AT).stoppedAt).toBe(LISTENED_AT);
  });
});

describe('recordAgentPid', () => {
  it('records the agent pid of the listening session', () => {
    const listening = recordAgentPid(aListening(), { ...SESSION, agentPid: AGENT_PID });

    expect(listening.agentPid).toBe(AGENT_PID);
  });

  it('ignores another session', () => {
    const listening = recordAgentPid(aListening(), { ...OTHER_SESSION, agentPid: AGENT_PID });

    expect(listening.agentPid).toBeNull();
  });

  it('keeps the known pid when the session does not know it', () => {
    const listening = recordAgentPid(aListening({ agentPid: AGENT_PID }), SESSION);

    expect(listening.agentPid).toBe(AGENT_PID);
  });
});

describe('isListenedBy', () => {
  it('knows the session by its id', () => {
    expect(isListenedBy(aListening(), SESSION)).toBe(true);
    expect(isListenedBy(aListening(), OTHER_SESSION)).toBe(false);
  });

  it('knows the session by the pid of its agent after its id changed', () => {
    const listening = aListening({ agentPid: AGENT_PID });

    expect(isListenedBy(listening, { ...OTHER_SESSION, agentPid: AGENT_PID })).toBe(true);
  });

  it('does not match two sessions that both have no pid', () => {
    expect(isListenedBy(aListening(), { sessionId: 'session-2', agentPid: null })).toBe(false);
  });

  it('is false once the listening stopped', () => {
    expect(isListenedBy(aListening({ stoppedAt: STOPPED_AT }), SESSION)).toBe(false);
  });
});

describe('findUndeliveredRound', () => {
  it('finds the first sent round not delivered yet', () => {
    const review = sent(sent(aReview()), SECOND_ROUND);
    const listening = aListening({ deliveredRoundIds: ['round-1'] });

    expect(findUndeliveredRound(listening, review)?.id).toBe('round-2');
  });

  it('finds nothing when every sent round was delivered', () => {
    const listening = aListening({ deliveredRoundIds: ['round-1'] });

    expect(findUndeliveredRound(listening, sent(aReview()))).toBeNull();
  });
});

describe('deliverRound', () => {
  it('marks the round delivered', () => {
    const [round] = sent(aReview()).sentRounds;
    if (round === undefined) throw new Error('The review has no sent round');

    const listening = expectSuccess(deliverRound(aListening(), round));

    expect(listening.deliveredRoundIds).toEqual(['round-1']);
  });

  it('refuses a round delivered already, so it reaches the agent once', () => {
    const [round] = sent(aReview()).sentRounds;
    if (round === undefined) throw new Error('The review has no sent round');

    const result = deliverRound(aListening({ deliveredRoundIds: ['round-1'] }), round);

    expect(result).toEqual({ ok: false, error: 'already-delivered' });
  });
});
