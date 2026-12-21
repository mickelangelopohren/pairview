import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserCommand } from '../../../src/page/open-in-browser.js';
import { createTempFolder } from './test-project.js';

export const MISSING_BROWSER: BrowserCommand = Object.freeze({
  command: 'pairview-test-no-such-browser',
  args: [],
});

// Starting it throws, as starting a blocked program does on Windows: no system takes a null
// character in a program's name.
export const BLOCKED_BROWSER: BrowserCommand = Object.freeze({
  command: 'pairview-test-blocked-browser\0',
  args: [],
});

// A script that stands in for a browser command: it records the link it was given, then exits
// with the given code. A Node script, so that it runs on Windows too.
export class TestBrowser {
  readonly command: BrowserCommand;
  private readonly linksPath: string;

  constructor(exitCode = 0) {
    const folder = createTempFolder();
    const scriptPath = join(folder, 'browser.mjs');
    this.linksPath = join(folder, 'links.txt');

    writeFileSync(
      scriptPath,
      [
        "import { appendFileSync } from 'node:fs';",
        `appendFileSync(${JSON.stringify(this.linksPath)}, process.argv[2] + '\\n');`,
        `process.exitCode = ${String(exitCode)};`,
      ].join('\n'),
    );

    this.command = { command: process.execPath, args: [scriptPath] };
  }

  readLinks(): readonly string[] {
    if (!existsSync(this.linksPath)) return [];

    return readFileSync(this.linksPath, 'utf8')
      .split('\n')
      .filter((line) => line !== '');
  }
}
