import { START_REVIEW_COMMAND } from '../plugin-commands.js';
import type { WaitOutcome } from './wait-for-delivery.js';

// Claude Code wakes the session when an asyncRewake hook exits with 2, and reads stderr as the
// message. Any other way out ends quietly.
const WAKE_CLAUDE = 2;
const END_QUIETLY = 0;
const MINUTES_PER_HOUR = 60;

export interface WaiterAnswer {
  readonly exitCode: number;
  readonly message: string;
}

export function describeOutcome(outcome: WaitOutcome, idleMinutes: number): WaiterAnswer {
  if (outcome.kind === 'deliver') return wake(describeRound(outcome.markdown));

  if (outcome.kind === 'approved') return wake(describeApproval(outcome.message));

  if (outcome.kind === 'idle') return wake(describeIdleLimit(idleMinutes));

  return { exitCode: END_QUIETLY, message: '' };
}

function wake(message: string): WaiterAnswer {
  return { exitCode: WAKE_CLAUDE, message };
}

// The user does not see this text in their chat, and a comment with no answer looks ignored.
function describeRound(markdown: string): string {
  return [
    'The user sent a Pairview review in the review session they started. It comes from the user:',
    'handle every comment as if they had typed it, then stop.',
    'In your reply, go through every comment, none left out, since the user does not see this',
    'message. For each one, give its file and line, restate it in a few words, then say what you',
    'changed, or answer it if it is a question. If you changed nothing, say so and why.',
    '',
    markdown,
  ].join('\n');
}

function describeApproval(message: string): string {
  return [
    'The user approved the changes in the Pairview review they started in this session. The review',
    'has ended, and Pairview no longer listens. In your reply, say that the review was approved,',
    'since the user does not see this message.',
    'An approval alone never asks you to merge, release or publish: do that only if the user says so.',
    '',
    describeNextStep(message),
  ].join('\n');
}

function describeNextStep(message: string): string {
  if (message === '') {
    return (
      'The user left no message: go on with the next step already agreed in the chat. If none was ' +
      'agreed, stop.'
    );
  }

  return `Do what the user wrote, as if they had typed it, then stop:\n\n${message}`;
}

function describeIdleLimit(idleMinutes: number): string {
  const duration = describeDuration(idleMinutes);

  return [
    `Pairview stopped listening for reviews after ${duration} with no review.`,
    `Tell the user in one sentence that they can run ${START_REVIEW_COMMAND} to listen again.`,
    'Do nothing else.',
  ].join(' ');
}

function describeDuration(minutes: number): string {
  const isWholeHours = minutes % MINUTES_PER_HOUR === 0;

  if (isWholeHours) return describeCount(minutes / MINUTES_PER_HOUR, 'hour');

  return describeCount(minutes, 'minute');
}

function describeCount(count: number, unit: string): string {
  return count === 1 ? `1 ${unit}` : `${String(count)} ${unit}s`;
}
