import { describe, expect, it } from 'vitest';
import { CLAUDE_PID, OTHER_SESSION, SESSION } from '../../support/fixtures/listening-fixtures.js';
import { appWithSentReview } from '../../support/helpers/listening-app.js';

describe('recordClaudePid', () => {
  it("records the listening session's Claude pid", async () => {
    const { app, review } = await appWithSentReview();
    await app.startListening({ reviewId: review.id, listener: SESSION });

    await app.recordClaudePid({ ...SESSION, claudePid: CLAUDE_PID });

    expect(app.listenings.all).toMatchObject([{ claudePid: CLAUDE_PID }]);
  });

  it('says when the session is not listening', async () => {
    const { app, review } = await appWithSentReview();
    await app.startListening({ reviewId: review.id, listener: SESSION });

    const result = await app.recordClaudePid({ ...OTHER_SESSION, claudePid: CLAUDE_PID });

    expect(result).toEqual({ ok: false, error: 'not-listening' });
    expect(app.listenings.all).toMatchObject([{ claudePid: null }]);
  });
});
