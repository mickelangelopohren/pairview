// Runs Pairview for the plugin. Claude Code starts this with node, so the plugin works on computers
// that block Git Bash or cmd.exe (ADR-008).
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { findPairview } from './find-pairview.mjs';

const STOP_SIGNALS = Object.freeze(/** @type {const} */ (['SIGINT', 'SIGTERM', 'SIGHUP']));

const PLUGIN_SCRIPT = join(import.meta.dirname, '../node_modules/pairview/dist/main.js');

const HOW_TO_INSTALL =
  'The Pairview plugin could not find Pairview. Install npm, then run ' +
  '"claude plugin update pairview@pairview". Or install the command yourself: ' +
  '"npm install -g pairview".\n';

const pairviewArgs = process.argv.slice(2);
const pairview = findPairview({
  platform: process.platform,
  searchPath: process.env.PATH ?? '',
  pluginScript: PLUGIN_SCRIPT,
  exists: existsSync,
  readText: (path) => readFileSync(path, 'utf8'),
});

// Claude Code tells its pid to hooks only, and the MCP server needs it too.
process.env.PAIRVIEW_AGENT_PID = String(process.ppid);

if (pairview.kind === 'script') {
  await runScript(pairview.path);
} else if (pairview.kind === 'missing') {
  reportMissing();
} else {
  runProgram(pairview.command, [...pairview.args, ...pairviewArgs]);
}

/**
 * Runs it in this same process, so that stopping this process stops Pairview.
 *
 * @param {string} path
 */
async function runScript(path) {
  // Pairview starts its page from the script named here.
  process.argv[1] = path;
  await import(pathToFileURL(path).href);
}

/**
 * @param {string} command
 * @param {readonly string[]} args
 */
function runProgram(command, args) {
  try {
    const child = spawn(command, args, { stdio: 'inherit', windowsHide: true });

    child.once('error', (error) => {
      if ('code' in error && error.code === 'ENOENT') {
        reportMissing();

        return;
      }

      reportFailure(command, error);
    });
    child.once('exit', (code) => {
      process.exit(code ?? 1);
    });

    for (const signal of STOP_SIGNALS) {
      process.on(signal, () => child.kill(signal));
    }
  } catch (error) {
    // Windows refuses a blocked program with an exception, not with an error event.
    reportFailure(command, error);
  }
}

function reportMissing() {
  process.stderr.write(HOW_TO_INSTALL);
  process.exitCode = 1;
}

/**
 * @param {string} command
 * @param {unknown} error
 */
function reportFailure(command, error) {
  const reason = error instanceof Error ? error.message : String(error);

  process.stderr.write(`The Pairview plugin could not run ${command}: ${reason}\n`);
  process.exitCode = 1;
}
