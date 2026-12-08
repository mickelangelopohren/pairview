import { describe, expect, it } from 'vitest';
import { parseArguments } from '../../src/parse-arguments.js';

describe('parseArguments', () => {
  it('needs no arguments', () => {
    expect(parseArguments([])).toEqual({ rootDir: null, port: 4870 });
  });

  it('reads the folder and the port', () => {
    const args = ['~/projects', '--port', '5000'];

    expect(parseArguments(args)).toEqual({ rootDir: '~/projects', port: 5000 });
  });

  it.each(['0', '65536', 'abc', '1e3', ''])('refuses the port "%s"', (port) => {
    expect(() => parseArguments([`--port=${port}`])).toThrow('The port must be');
  });

  it('refuses unknown options and extra folders', () => {
    expect(() => parseArguments(['--host'])).toThrow('--host');
    expect(() => parseArguments(['a', 'b'])).toThrow('only one');
  });
});
