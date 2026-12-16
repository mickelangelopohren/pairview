import { parseArgs } from 'node:util';
import { UserError } from './user-error.js';

const DEFAULT_PORT = 4870;
const MAX_PORT = 65535;
// Long enough for a big review with breaks. The plugin's hook timeout must stay longer than this.
const DEFAULT_IDLE_MINUTES = 480;

const MCP_COMMAND = 'mcp';
const WAIT_COMMAND = 'wait';
const SESSION_START_COMMAND = 'session-start';

export interface WebArguments {
  readonly command: 'web';
  readonly rootDir: string | null;
  readonly port: number;
  readonly opensBrowser: boolean;
  // Set when start_review starts the page for a review: it stops once the reviews it has shown
  // have ended.
  readonly forReviewId: string | null;
}

export interface McpArguments {
  readonly command: 'mcp';
}

export interface WaitArguments {
  readonly command: 'wait';
  readonly idleMinutes: number;
}

// Claude Code's SessionStart hook runs it, to record which Claude process runs the session.
export interface SessionStartArguments {
  readonly command: 'session-start';
}

export type CliArguments = WebArguments | McpArguments | WaitArguments | SessionStartArguments;

interface OptionValues {
  readonly port?: string | undefined;
  readonly 'idle-minutes'?: string | undefined;
  readonly 'for-review'?: string | undefined;
  readonly 'no-open'?: boolean | undefined;
}

// A folder named like a command can still be opened as a path, such as ./mcp or ./wait.
export function parseArguments(args: readonly string[]): CliArguments {
  const { positionals, values } = readArguments(args);
  const [first = null, ...others] = positionals;

  if (first === MCP_COMMAND) return parseMcpArguments(others, values);

  if (first === WAIT_COMMAND) return parseWaitArguments(others, values);

  if (first === SESSION_START_COMMAND) return parseSessionStartArguments(others, values);

  if (others.length > 0) throw new UserError('Choose only one projects folder.');

  if (values['idle-minutes'] !== undefined) {
    throw new UserError('--idle-minutes is an option of pairview wait.');
  }

  const forReviewId = parseReviewId(values['for-review']);
  // start_review opens the review itself, so its page must not open a second tab.
  const opensBrowser = forReviewId === null && values['no-open'] !== true;

  return {
    command: 'web',
    rootDir: first,
    port: parsePort(values.port),
    opensBrowser,
    forReviewId,
  };
}

function parseMcpArguments(others: readonly string[], values: OptionValues): McpArguments {
  refuseExtras(MCP_COMMAND, others, values);

  return { command: 'mcp' };
}

function parseSessionStartArguments(
  others: readonly string[],
  values: OptionValues,
): SessionStartArguments {
  refuseExtras(SESSION_START_COMMAND, others, values);

  return { command: 'session-start' };
}

function refuseExtras(command: string, others: readonly string[], values: OptionValues): void {
  const hasExtras = others.length > 0 || Object.values(values).some(isGiven);

  if (hasExtras) throw new UserError(`pairview ${command} takes no folder or options.`);
}

function parseWaitArguments(others: readonly string[], values: OptionValues): WaitArguments {
  const { 'idle-minutes': idleMinutes, ...otherValues } = values;
  const hasExtras = others.length > 0 || Object.values(otherValues).some(isGiven);

  if (hasExtras) throw new UserError('pairview wait takes no folder, and only --idle-minutes.');

  return { command: 'wait', idleMinutes: parseIdleMinutes(idleMinutes) };
}

function isGiven(value: string | boolean | undefined): boolean {
  return value !== undefined;
}

function readArguments(args: readonly string[]): {
  readonly positionals: readonly string[];
  readonly values: OptionValues;
} {
  try {
    return parseArgs({
      args: [...args],
      allowPositionals: true,
      options: {
        port: { type: 'string' },
        'idle-minutes': { type: 'string' },
        'for-review': { type: 'string' },
        'no-open': { type: 'boolean' },
      },
    });
  } catch (error) {
    if (error instanceof TypeError) throw new UserError(error.message);

    throw error;
  }
}

function parsePort(text: string | undefined): number {
  if (text === undefined) return DEFAULT_PORT;

  const port = Number(text);
  const isValid = /^\d+$/.test(text) && port >= 1 && port <= MAX_PORT;

  if (!isValid) throw new UserError(`The port must be a number from 1 to ${String(MAX_PORT)}.`);

  return port;
}

function parseReviewId(text: string | undefined): string | null {
  if (text === undefined) return null;

  if (text === '') throw new UserError('--for-review needs the id of a review.');

  return text;
}

function parseIdleMinutes(text: string | undefined): number {
  if (text === undefined) return DEFAULT_IDLE_MINUTES;

  const minutes = Number(text);
  const isValid = /^\d+$/.test(text) && minutes >= 1;

  if (!isValid) throw new UserError('--idle-minutes must be a whole number of 1 or more.');

  return minutes;
}
