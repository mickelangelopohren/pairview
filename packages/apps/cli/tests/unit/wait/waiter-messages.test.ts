import { describe, expect, it } from 'vitest';
import { describeOutcome } from '../../../src/wait/waiter-messages.js';

describe('describeOutcome', () => {
  it('wakes Claude with the round, and asks it to say what it fixed', () => {
    const answer = describeOutcome({ kind: 'deliver', markdown: '# Round 2' }, 60);

    expect(answer.exitCode).toBe(2);
    expect(answer.message).toContain('restate each comment');
    expect(answer.message.endsWith('\n\n# Round 2')).toBe(true);
  });

  it('wakes Claude once at the idle limit, to tell the user how to listen again', () => {
    const answer = describeOutcome({ kind: 'idle' }, 60);

    expect(answer).toEqual({
      exitCode: 2,
      message:
        'Pairview stopped listening for reviews after 60 minutes with no review. ' +
        'Tell the user in one sentence that they can run /pairview:start-review to listen again. ' +
        'Do nothing else.',
    });
  });

  it('says one minute in the singular', () => {
    expect(describeOutcome({ kind: 'idle' }, 1).message).toContain('after 1 minute with');
  });

  it('ends quietly otherwise', () => {
    expect(describeOutcome({ kind: 'quit', reason: 'replaced' }, 60)).toEqual({
      exitCode: 0,
      message: '',
    });
  });
});
