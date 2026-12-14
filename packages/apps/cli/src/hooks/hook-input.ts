import { UserError } from '../user-error.js';

// Session ids name files in the config folder, so only safe characters are accepted.
const SESSION_ID = /^[\w-]+$/;

export interface HookInput {
  readonly sessionId: string;
}

// Claude Code gives a hook its session as JSON on stdin.
export function readHookInput(text: string, missingInputMessage: string): HookInput {
  const input = parseJson(text);
  const sessionId = readSessionId(input);

  if (sessionId === null) throw new UserError(missingInputMessage);

  return { sessionId };
}

// Claude Code gives hooks, and only hooks, its own pid in CLAUDE_PID.
export function readAgentPid(value: string | undefined): number | null {
  const pid = Number(value);

  return Number.isInteger(pid) && pid > 0 ? pid : null;
}

export function isSafeSessionId(sessionId: string): boolean {
  return SESSION_ID.test(sessionId);
}

function readSessionId(input: unknown): string | null {
  if (typeof input !== 'object' || input === null || !('session_id' in input)) return null;

  const sessionId = input.session_id;
  const isValid = typeof sessionId === 'string' && isSafeSessionId(sessionId);

  return isValid ? sessionId : null;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) return null;

    throw error;
  }
}
