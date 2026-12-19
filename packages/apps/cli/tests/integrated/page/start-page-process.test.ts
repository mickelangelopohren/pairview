import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { startPageProcess } from '../../../src/page/start-page-process.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

const WAIT_STEP_MS = 10;
// Most of a test's 5 s: starting a process can take seconds on a busy Windows runner.
const WAIT_LIMIT_MS = 4500;

function readText(path: string): string {
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

describe('startPageProcess', () => {
  it('runs the page command with its arguments', async () => {
    const markerPath = join(createTempFolder(), 'started.txt');
    // Node runs on every computer that runs these tests; a shell may not be on the PATH.
    const writeMarker = `require('node:fs').writeFileSync(${JSON.stringify(markerPath)}, 'started')`;

    startPageProcess({ command: process.execPath, args: ['-e', writeMarker] });

    // The file can exist before its text is written, so wait for the text.
    await vi.waitFor(
      () => {
        expect(readText(markerPath)).toBe('started');
      },
      { timeout: WAIT_LIMIT_MS, interval: WAIT_STEP_MS },
    );
  });

  it('does not fail when the command cannot run', () => {
    expect(() => {
      startPageProcess({ command: 'pairview-test-no-such-command', args: [] });
    }).not.toThrow();
  });
});
