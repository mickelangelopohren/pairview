import { describe, expect, it } from 'vitest';
import { AGENT_PID, OTHER_SESSION, SESSION } from '../../support/fixtures/listening-fixtures.js';
import { appWithSentReview } from '../../support/helpers/listening-app.js';

describe('recordAgentPid', () => {
  it('records the agent pid of the listening session', async () => {
    const { app, review } = await appWithSentReview();
    await app.startListening({ reviewId: review.id, listener: SESSION });

    await app.recordAgentPid({ ...SESSION, agentPid: AGENT_PID });

    expect(app.listenings.all).toMatchObject([{ agentPid: AGENT_PID }]);
  });

  it('writes nothing when the agent pid is already recorded', async () => {
    const { app, review } = await appWithSentReview();
    await app.startListening({ reviewId: review.id, listener: SESSION });
    await app.recordAgentPid({ ...SESSION, agentPid: AGENT_PID });
    const updatesBefore = app.listenings.updateCount;

    const result = await app.recordAgentPid({ ...SESSION, agentPid: AGENT_PID });

    expect(result).toMatchObject({ ok: true, value: { agentPid: AGENT_PID } });
    expect(app.listenings.updateCount).toBe(updatesBefore);
  });

  it('says when the session is not listening', async () => {
    const { app, review } = await appWithSentReview();
    await app.startListening({ reviewId: review.id, listener: SESSION });

    const result = await app.recordAgentPid({ ...OTHER_SESSION, agentPid: AGENT_PID });

    expect(result).toEqual({ ok: false, error: 'not-listening' });
    expect(app.listenings.all).toMatchObject([{ agentPid: null }]);
  });
});
