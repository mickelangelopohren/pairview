import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const runFile = promisify(execFile);

const HELPERS = import.meta.dirname;
// --import takes a URL: on Windows a plain path reads as one with the drive letter as its scheme.
const SOURCE_HOOKS = pathToFileURL(join(HELPERS, 'source-hooks.ts')).href;
const OPEN_DATABASE_PROCESS = join(HELPERS, 'open-database-process.ts');

// Enough for every process to have started, so that they all open the database at once.
const START_DELAY_MS = 1000;

// Opens the database from separate processes at the same moment, as the web app and the MCP
// server can. Returns what each process printed.
export async function openInProcesses(path: string, count: number): Promise<readonly string[]> {
  const startAt = String(Date.now() + START_DELAY_MS);
  const args = ['--import', SOURCE_HOOKS, OPEN_DATABASE_PROCESS, path, startAt];
  const processes = Array.from({ length: count }, () => runFile(process.execPath, args));
  const outputs = await Promise.all(processes);

  return outputs.map(({ stdout }) => stdout);
}
