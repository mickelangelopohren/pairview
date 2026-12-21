import { join } from 'node:path';
import { text as readStream } from 'node:stream/consumers';
import { readAgentPid, readHookInput } from '../hooks/hook-input.js';
import type { WaitArguments } from '../parse-arguments.js';
import { runWaiter } from '../wait/run-waiter.js';
import { describeOutcome } from '../wait/waiter-messages.js';

const MS_PER_MINUTE = 60_000;
const POLL_MS = 1000;

// Claude Code's Stop hook runs this after every turn. CLAUDE_PID is set only for hooks.
export async function runWait(
  args: WaitArguments,
  configFolder: string,
  databasePath: string,
): Promise<void> {
  const hookText = await readStream(process.stdin);
  const { sessionId } = readHookInput(
    hookText,
    'pairview wait needs the Stop hook input on stdin.',
  );
  const agentPid = readAgentPid(process.env.CLAUDE_PID);
  const outcome = await runWaiter({
    databasePath,
    waitersFolder: join(configFolder, 'waiters'),
    listener: { sessionId, agentPid },
    limits: { idleMs: args.idleMinutes * MS_PER_MINUTE, pollMs: POLL_MS },
  });
  const { exitCode, message } = describeOutcome(outcome, args.idleMinutes);

  if (message !== '') process.stderr.write(message);

  process.exitCode = exitCode;
}
