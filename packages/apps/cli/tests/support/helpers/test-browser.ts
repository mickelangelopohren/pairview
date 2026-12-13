import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserCommand } from '../../../src/page/open-in-browser.js';
import { createTempFolder } from './test-project.js';

export const MISSING_BROWSER: BrowserCommand = Object.freeze({
  command: 'pairview-test-no-such-browser',
  args: [],
});

// A script that stands in for a browser command: it records the link it was given, then exits
// with the given code.
export class TestBrowser {
  readonly command: BrowserCommand;
  private readonly linksPath: string;

  constructor(exitCode = 0) {
    const folder = createTempFolder();
    const scriptPath = join(folder, 'browser');
    this.linksPath = join(folder, 'links.txt');

    writeFileSync(
      scriptPath,
      `#!/bin/sh\nprintf '%s\\n' "$1" >> '${this.linksPath}'\nexit ${String(exitCode)}\n`,
    );
    chmodSync(scriptPath, 0o700);

    this.command = { command: scriptPath, args: [] };
  }

  readLinks(): readonly string[] {
    if (!existsSync(this.linksPath)) return [];

    return readFileSync(this.linksPath, 'utf8')
      .split('\n')
      .filter((line) => line !== '');
  }
}
