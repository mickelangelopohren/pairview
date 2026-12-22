import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { text } from 'node:stream/consumers';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const IS_WINDOWS = process.platform === 'win32';
const REPO_ROOT = join(import.meta.dirname, '../../../../../..');
const LAUNCHER = join(REPO_ROOT, 'plugins/claude-code/launcher/run-pairview.mjs');
const OWNER_CAN_RUN = 0o700;
const TEST_TIMEOUT_MS = 20_000;

const ECHO_SCRIPT = `
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  console.log(JSON.stringify({ script: process.argv[1], args: process.argv.slice(2), input }));
  console.error('a review arrived');
  process.exitCode = 2;
`;

const AGENT_PID_SCRIPT = 'console.log(process.env.PAIRVIEW_AGENT_PID);';

const WAITING_SCRIPT = `
  console.log(process.pid);
  setInterval(() => undefined, 1000);
`;

interface Finished {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

describe('the plugin launcher', { timeout: TEST_TIMEOUT_MS }, () => {
  let folder: string;
  let waitingPid: number | undefined;

  beforeEach(() => {
    waitingPid = undefined;
    folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'pairview-launcher-')));
  });

  afterEach(() => {
    if (waitingPid !== undefined && isRunning(waitingPid)) process.kill(waitingPid);

    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  });

  // Installs a pairview command that runs this script, as npm does on each system.
  function installPairview(script: string): string {
    const scriptPath = join(folder, 'main.js');
    writeFileSync(join(folder, 'package.json'), '{ "type": "module" }');
    writeFileSync(scriptPath, script);

    if (IS_WINDOWS) {
      writeFileSync(join(folder, 'pairview.cmd'), '@node "%~dp0\\main.js" %*\r\n');
    } else {
      const shim = `#!/bin/sh\nexec node "${scriptPath}" "$@"\n`;
      writeFileSync(join(folder, 'pairview'), shim, { mode: OWNER_CAN_RUN });
    }

    return scriptPath;
  }

  function startLauncher(args: readonly string[], searchPath: string): ChildProcess {
    return spawn(process.execPath, [LAUNCHER, ...args], {
      env: { ...process.env, PATH: searchPath },
    });
  }

  async function finish(launcher: ChildProcess, input: string): Promise<Finished> {
    launcher.stdin?.end(input);
    const [stdout, stderr] = await Promise.all([
      launcher.stdout ? text(launcher.stdout) : '',
      launcher.stderr ? text(launcher.stderr) : '',
      once(launcher, 'close'),
    ]);

    return { code: launcher.exitCode, stdout, stderr };
  }

  it('passes on the arguments, the input, the output and the exit code', async () => {
    const scriptPath = installPairview(ECHO_SCRIPT);
    const searchPath = [folder, process.env.PATH].join(delimiter);

    const finished = await finish(startLauncher(['wait', '--idle'], searchPath), 'hook input');

    expect(JSON.parse(finished.stdout)).toEqual({
      script: scriptPath,
      args: ['wait', '--idle'],
      input: 'hook input',
    });
    expect(finished.stderr).toBe('a review arrived\n');
    expect(finished.code).toBe(2);
  });

  it('tells Pairview which process started the plugin', async () => {
    installPairview(AGENT_PID_SCRIPT);
    const searchPath = [folder, process.env.PATH].join(delimiter);

    const finished = await finish(startLauncher(['mcp'], searchPath), '');

    expect(finished.stdout.trim()).toBe(String(process.pid));
  });

  // With only this folder on PATH, no cmd.exe can be found.
  it.runIf(IS_WINDOWS)('needs no cmd.exe on Windows', async () => {
    installPairview(ECHO_SCRIPT);

    const finished = await finish(startLauncher(['wait'], folder), '');

    expect(finished.stderr).toBe('a review arrived\n');
    expect(finished.code).toBe(2);
  });

  it('says which program it could not run', async () => {
    const program = IS_WINDOWS ? 'cmd.exe' : 'pairview';

    const finished = await finish(startLauncher(['wait'], folder), '');

    expect(finished.stderr).toContain(`The Pairview plugin could not run ${program}: `);
    expect(finished.code).toBe(1);
  });

  it('stops Pairview when Claude Code stops it', async () => {
    installPairview(WAITING_SCRIPT);
    const searchPath = [folder, dirname(process.execPath), process.env.PATH].join(delimiter);
    const launcher = startLauncher(['wait'], searchPath);
    const [firstOutput] = (await once(launcher.stdout ?? launcher, 'data')) as [Buffer];
    waitingPid = Number(firstOutput.toString());

    launcher.kill();
    await once(launcher, 'close');

    expect(isRunning(waitingPid)).toBe(false);
  });
});

function isRunning(pid: number): boolean {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}
