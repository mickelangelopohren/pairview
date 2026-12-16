import { describe, expect, it } from 'vitest';
import { parseArguments } from '../../src/parse-arguments.js';

describe('parseArguments', () => {
  it('needs no arguments', () => {
    expect(parseArguments([])).toEqual({
      command: 'web',
      rootDir: null,
      port: 4870,
      opensBrowser: true,
      forReviewId: null,
    });
  });

  it('reads the folder and the port', () => {
    const args = ['~/projects', '--port', '5000'];

    expect(parseArguments(args)).toMatchObject({ rootDir: '~/projects', port: 5000 });
  });

  it.each(['0', '65536', 'abc', '1e3', ''])('refuses the port "%s"', (port) => {
    expect(() => parseArguments([`--port=${port}`])).toThrow('The port must be');
  });

  it('does not open the browser when asked not to', () => {
    expect(parseArguments(['--no-open'])).toMatchObject({ command: 'web', opensBrowser: false });
  });

  it('leaves opening the browser to start_review for a page it started', () => {
    expect(parseArguments(['--for-review', 'review-1'])).toMatchObject({ opensBrowser: false });
  });

  it('keeps --no-open to the page', () => {
    expect(() => parseArguments(['mcp', '--no-open'])).toThrow('takes no folder or options');
    expect(() => parseArguments(['wait', '--no-open'])).toThrow('pairview wait takes no folder');
  });

  it('reads the mcp command', () => {
    expect(parseArguments(['mcp'])).toEqual({ command: 'mcp' });
  });

  it('opens a folder named mcp when given as a path', () => {
    expect(parseArguments(['./mcp'])).toMatchObject({ command: 'web', rootDir: './mcp' });
  });

  it('refuses a folder or options after the mcp command', () => {
    expect(() => parseArguments(['mcp', '~/projects'])).toThrow('takes no folder or options');
    expect(() => parseArguments(['mcp', '--port', '5000'])).toThrow('takes no folder or options');
  });

  it('reads the session-start command', () => {
    expect(parseArguments(['session-start'])).toEqual({ command: 'session-start' });
  });

  it('refuses a folder or options after the session-start command', () => {
    expect(() => parseArguments(['session-start', '~/projects'])).toThrow(
      'pairview session-start takes no folder or options',
    );
    expect(() => parseArguments(['session-start', '--idle-minutes', '5'])).toThrow(
      'pairview session-start takes no folder or options',
    );
  });

  it('refuses unknown options and extra folders', () => {
    expect(() => parseArguments(['--host'])).toThrow('--host');
    expect(() => parseArguments(['a', 'b'])).toThrow('only one');
  });

  it('reads the wait command, with an idle limit of 8 hours by default', () => {
    expect(parseArguments(['wait'])).toEqual({ command: 'wait', idleMinutes: 480 });
    expect(parseArguments(['wait', '--idle-minutes', '90'])).toEqual({
      command: 'wait',
      idleMinutes: 90,
    });
  });

  it.each(['0', '1.5', 'abc', ''])('refuses the idle limit "%s"', (minutes) => {
    expect(() => parseArguments(['wait', `--idle-minutes=${minutes}`])).toThrow(
      '--idle-minutes must be',
    );
  });

  it('refuses a folder or the port after the wait command', () => {
    expect(() => parseArguments(['wait', '~/projects'])).toThrow('pairview wait takes no folder');
    expect(() => parseArguments(['wait', '--port', '5000'])).toThrow(
      'pairview wait takes no folder',
    );
  });

  it('reads the review the page was started for', () => {
    expect(parseArguments(['--for-review', 'review-1'])).toMatchObject({
      command: 'web',
      forReviewId: 'review-1',
    });
  });

  it('refuses a page started for no review id', () => {
    expect(() => parseArguments(['--for-review', ''])).toThrow('needs the id of a review');
    expect(() => parseArguments(['--for-review'])).toThrow();
  });

  it('keeps the review the page was started for to the page', () => {
    expect(() => parseArguments(['mcp', '--for-review', 'review-1'])).toThrow('takes no folder');
    expect(() => parseArguments(['wait', '--for-review', 'review-1'])).toThrow(
      'pairview wait takes no folder',
    );
  });

  it('keeps the idle limit for the wait command', () => {
    expect(() => parseArguments(['--idle-minutes', '5'])).toThrow('option of pairview wait');
    expect(() => parseArguments(['mcp', '--idle-minutes', '5'])).toThrow('takes no folder');
  });
});
