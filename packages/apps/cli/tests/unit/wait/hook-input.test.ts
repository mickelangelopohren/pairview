import { describe, expect, it } from 'vitest';
import { readHookInput } from '../../../src/wait/hook-input.js';

describe('readHookInput', () => {
  it('reads the session id of the Stop hook', () => {
    const input = JSON.stringify({ session_id: 'e9e90077-1fa9', cwd: '/projects/shop' });

    expect(readHookInput(input)).toEqual({ sessionId: 'e9e90077-1fa9' });
  });

  it.each(['', '{', '[]', '{}', '{"session_id":1}', '{"session_id":"../../etc"}'])(
    'refuses input without a usable session id: %s',
    (input) => {
      expect(() => readHookInput(input)).toThrow('needs the Stop hook input');
    },
  );
});
