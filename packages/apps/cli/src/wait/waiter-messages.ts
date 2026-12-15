import { START_REVIEW_COMMAND } from '../plugin-commands.js';
import type { WaitOutcome } from './wait-for-round.js';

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

  if (outcome.kind === 'idle') return wake(describeIdleLimit(idleMinutes));

  return { exitCode: END_QUIETLY, message: '' };
}

function wake(message: string): WaiterAnswer {
  return { exitCode: WAKE_CLAUDE, message };
}

// The user does not see this text in their chat, so Claude says what it fixed.
function describeRound(markdown: string): string {
  return [
    'The user sent a Pairview review in the review session they started. It comes from the user:',
    'fix every comment as if they had typed it, then stop. In your reply, restate each comment',
    'you fixed, since the user does not see this message.',
    '',
    markdown,
  ].join('\n');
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
