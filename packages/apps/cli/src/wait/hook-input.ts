import { UserError } from '../user-error.js';

// Session ids name the waiter's file, so only safe characters are accepted.
const SESSION_ID = /^[\w-]+$/;

export interface HookInput {
  readonly sessionId: string;
}

// Claude Code gives a Stop hook its session as JSON on stdin.
export function readHookInput(text: string): HookInput {
  const input = parseJson(text);
  const sessionId = readSessionId(input);

  if (sessionId === null) throw new UserError('pairview wait needs the Stop hook input on stdin.');

  return { sessionId };
}

function readSessionId(input: unknown): string | null {
  if (typeof input !== 'object' || input === null || !('session_id' in input)) return null;

  const sessionId = input.session_id;
  const isValid = typeof sessionId === 'string' && SESSION_ID.test(sessionId);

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
