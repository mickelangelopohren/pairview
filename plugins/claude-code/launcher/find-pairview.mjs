import { win32 } from 'node:path';

/**
 * @typedef {{ readonly kind: 'script', readonly path: string }} PairviewScript
 * @typedef {{
 *   readonly kind: 'program',
 *   readonly command: string,
 *   readonly args: readonly string[],
 * }} PairviewProgram
 * @typedef {{ readonly kind: 'missing' }} PairviewMissing
 *
 * @typedef {object} Computer
 * @property {NodeJS.Platform} platform
 * @property {string} searchPath The value of PATH.
 * @property {string} pluginScript Where Claude Code puts Pairview's script when it installs the plugin.
 * @property {(path: string) => boolean} exists
 * @property {(path: string) => string} readText
 */

/** @type {PairviewProgram} */
const PAIRVIEW_COMMAND = Object.freeze({ kind: 'program', command: 'pairview', args: [] });

// The last resort: it runs any shim, but some computers block it.
/** @type {PairviewProgram} */
const PAIRVIEW_THROUGH_CMD = Object.freeze({
  kind: 'program',
  command: 'cmd.exe',
  args: ['/d', '/s', '/c', 'pairview'],
});

// npm writes "%dp0%\<script>" and pnpm "%~dp0\<script>".
const SCRIPT_IN_SHIM = /"%(?:dp0%|~dp0)\\([^"]+\.js)"/i;

// yarn's shim calls another shim, which names the script.
const SHIM_IN_SHIM = /"%~dp0\\([^"]+\.cmd)"/i;

const MAX_SHIMS_FOLLOWED = 3;

/** @type {PairviewMissing} */
const PAIRVIEW_MISSING = Object.freeze({ kind: 'missing' });

/**
 * The plugin's own copy comes first, since it is the version the plugin was made for. It is missing
 * when npm could not install it, and for a plugin that runs from a local folder (ADR-009).
 *
 * @param {Computer} computer
 * @returns {PairviewScript | PairviewProgram | PairviewMissing}
 */
export function findPairview(computer) {
  const { pluginScript, platform } = computer;

  if (computer.exists(pluginScript)) return { kind: 'script', path: pluginScript };

  if (platform !== 'win32') return PAIRVIEW_COMMAND;

  return findOnWindowsPath(computer);
}

/**
 * Installers put a .cmd shim on PATH on Windows, which only cmd.exe can run. The shim names the
 * script it starts, so node can run that script itself.
 *
 * @param {Computer} computer
 * @returns {PairviewScript | PairviewProgram | PairviewMissing}
 */
function findOnWindowsPath(computer) {
  for (const folder of computer.searchPath.split(win32.delimiter)) {
    if (folder === '') continue;

    const program = win32.join(folder, 'pairview.exe');

    if (computer.exists(program)) return { kind: 'program', command: program, args: [] };

    const shim = win32.join(folder, 'pairview.cmd');

    if (computer.exists(shim)) return findShimTarget(computer, shim);
  }

  return PAIRVIEW_MISSING;
}

/**
 * @param {Computer} computer
 * @param {string} firstShim
 * @returns {PairviewScript | PairviewProgram}
 */
function findShimTarget(computer, firstShim) {
  let shim = firstShim;

  for (let followed = 0; followed < MAX_SHIMS_FOLLOWED; followed += 1) {
    if (!computer.exists(shim)) break;

    const text = computer.readText(shim);
    const folder = win32.dirname(shim);
    const script = SCRIPT_IN_SHIM.exec(text)?.[1];

    if (script !== undefined) return { kind: 'script', path: win32.join(folder, script) };

    const nextShim = SHIM_IN_SHIM.exec(text)?.[1];

    if (nextShim === undefined) break;

    shim = win32.join(folder, nextShim);
  }

  return PAIRVIEW_THROUGH_CMD;
}
