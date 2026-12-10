import { describe, expect, it } from 'vitest';
import { parseArguments } from '../../src/parse-arguments.js';

describe('parseArguments', () => {
  it('needs no arguments', () => {
    expect(parseArguments([])).toEqual({ command: 'web', rootDir: null, port: 4870 });
  });

  it('reads the folder and the port', () => {
    const args = ['~/projects', '--port', '5000'];

    expect(parseArguments(args)).toEqual({ command: 'web', rootDir: '~/projects', port: 5000 });
  });

  it.each(['0', '65536', 'abc', '1e3', ''])('refuses the port "%s"', (port) => {
    expect(() => parseArguments([`--port=${port}`])).toThrow('The port must be');
  });

  it('reads the mcp command', () => {
    expect(parseArguments(['mcp'])).toEqual({ command: 'mcp' });
  });

  it('opens a folder named mcp when given as a path', () => {
    expect(parseArguments(['./mcp'])).toEqual({ command: 'web', rootDir: './mcp', port: 4870 });
  });

  it('refuses a folder or options after the mcp command', () => {
    expect(() => parseArguments(['mcp', '~/projects'])).toThrow('takes no folder or options');
    expect(() => parseArguments(['mcp', '--port', '5000'])).toThrow('takes no folder or options');
  });

  it('refuses unknown options and extra folders', () => {
    expect(() => parseArguments(['--host'])).toThrow('--host');
    expect(() => parseArguments(['a', 'b'])).toThrow('only one');
  });
});
