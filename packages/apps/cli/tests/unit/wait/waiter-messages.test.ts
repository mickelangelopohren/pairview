import { describe, expect, it } from 'vitest';
import { describeOutcome } from '../../../src/wait/waiter-messages.js';

describe('describeOutcome', () => {
  it('wakes Claude with the round, and asks it to answer every comment', () => {
    const answer = describeOutcome({ kind: 'deliver', markdown: '# Round 2' }, 60);

    expect(answer.exitCode).toBe(2);
    expect(answer.message).toContain('go through every comment, none left out');
    expect(answer.message).toContain('give its file and line');
    expect(answer.message).toContain('If you changed nothing, say so and why');
    expect(answer.message.endsWith('\n\n# Round 2')).toBe(true);
  });

  it('wakes Claude with what the user wrote when approving', () => {
    const answer = describeOutcome({ kind: 'approved', message: 'Open the PR' }, 60);

    expect(answer.exitCode).toBe(2);
    expect(answer.message).toContain('The user approved the changes');
    expect(answer.message).toContain('never asks you to merge, release or publish');
    expect(answer.message.endsWith('\n\nOpen the PR')).toBe(true);
  });

  it('tells Claude to go on with what was agreed when the approval has no message', () => {
    const { exitCode, message } = describeOutcome({ kind: 'approved', message: '' }, 60);

    expect(exitCode).toBe(2);
    expect(message).toContain('go on with the next step already agreed in the chat');
  });

  it('wakes Claude once at the idle limit, to tell the user how to listen again', () => {
    const answer = describeOutcome({ kind: 'idle' }, 480);

    expect(answer).toEqual({
      exitCode: 2,
      message:
        'Pairview stopped listening for reviews after 8 hours with no review. ' +
        'Tell the user in one sentence that they can run /pairview:start-review to listen again. ' +
        'Do nothing else.',
    });
  });

  it.each([
    [1, '1 minute'],
    [60, '1 hour'],
    [90, '90 minutes'],
  ])('tells an idle limit of %i minutes as "%s"', (idleMinutes, duration) => {
    const { message } = describeOutcome({ kind: 'idle' }, idleMinutes);

    expect(message).toContain(`after ${duration} with`);
  });

  it('ends quietly otherwise', () => {
    expect(describeOutcome({ kind: 'quit', reason: 'replaced' }, 60)).toEqual({
      exitCode: 0,
      message: '',
    });
  });
});
