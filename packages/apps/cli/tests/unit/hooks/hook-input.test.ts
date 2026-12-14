import { describe, expect, it } from 'vitest';
import { isSafeSessionId, readAgentPid, readHookInput } from '../../../src/hooks/hook-input.js';

const MISSING_INPUT = 'pairview wait needs the Stop hook input on stdin.';

describe('readHookInput', () => {
  it('reads the session id of the hook', () => {
    const input = JSON.stringify({ session_id: 'e9e90077-1fa9', cwd: '/projects/shop' });

    expect(readHookInput(input, MISSING_INPUT)).toEqual({ sessionId: 'e9e90077-1fa9' });
  });

  it.each(['', '{', '[]', '{}', '{"session_id":1}', '{"session_id":"../../etc"}'])(
    'refuses input without a usable session id: %s',
    (input) => {
      expect(() => readHookInput(input, MISSING_INPUT)).toThrow(MISSING_INPUT);
    },
  );
});

describe('isSafeSessionId', () => {
  it('accepts the ids Claude Code gives', () => {
    expect(isSafeSessionId('e9e90077-1fa9-4c2b-9f53-2b1c0d6a7e11')).toBe(true);
  });

  it.each(['', '../etc', 'a/b', 'a b', 'a\\b'])(
    'refuses an id that is no safe file name: %s',
    (id) => {
      expect(isSafeSessionId(id)).toBe(false);
    },
  );
});

describe('readAgentPid', () => {
  it('reads a process id', () => {
    expect(readAgentPid('4242')).toBe(4242);
  });

  it.each([undefined, '', '0', '-1', '1.5', 'abc'])('reads no pid from %s', (value) => {
    expect(readAgentPid(value)).toBeNull();
  });
});
