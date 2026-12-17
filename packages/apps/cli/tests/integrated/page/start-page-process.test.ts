import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { startPageProcess } from '../../../src/page/start-page-process.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

const WAIT_STEP_MS = 10;
const WAIT_STEPS = 200;

// The shell creates the file before it writes to it, so an empty file is not ready yet.
async function waitForText(path: string): Promise<string> {
  for (let step = 0; step < WAIT_STEPS && readText(path) === ''; step += 1) {
    await sleep(WAIT_STEP_MS);
  }

  return readText(path);
}

function readText(path: string): string {
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

describe('startPageProcess', () => {
  it('runs the page command with its arguments', async () => {
    const markerPath = join(createTempFolder(), 'started.txt');

    startPageProcess({ command: 'sh', args: ['-c', `printf started > '${markerPath}'`] });

    expect(await waitForText(markerPath)).toBe('started');
  });

  it('does not fail when the command cannot run', () => {
    expect(() => {
      startPageProcess({ command: 'pairview-test-no-such-command', args: [] });
    }).not.toThrow();
  });
});
