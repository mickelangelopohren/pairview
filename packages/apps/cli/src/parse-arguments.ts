import { parseArgs } from 'node:util';
import { UserError } from './user-error.js';

const DEFAULT_PORT = 4870;
const MAX_PORT = 65535;

const MCP_COMMAND = 'mcp';

export interface WebArguments {
  readonly command: 'web';
  readonly rootDir: string | null;
  readonly port: number;
}

export interface McpArguments {
  readonly command: 'mcp';
}

export type CliArguments = WebArguments | McpArguments;

// A folder named mcp can still be opened as ./mcp.
export function parseArguments(args: readonly string[]): CliArguments {
  const { positionals, values } = readArguments(args);
  const [first = null, ...others] = positionals;

  if (first === MCP_COMMAND) return parseMcpArguments(others, values);
  if (others.length > 0) throw new UserError('Choose only one projects folder.');

  return { command: 'web', rootDir: first, port: parsePort(values.port) };
}

function parseMcpArguments(
  others: readonly string[],
  values: { readonly port?: string | undefined },
): McpArguments {
  const hasExtras = others.length > 0 || values.port !== undefined;

  if (hasExtras) throw new UserError('pairview mcp takes no folder or options.');

  return { command: 'mcp' };
}

function readArguments(args: readonly string[]): {
  readonly positionals: readonly string[];
  readonly values: { readonly port?: string | undefined };
} {
  try {
    return parseArgs({
      args: [...args],
      allowPositionals: true,
      options: { port: { type: 'string' } },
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
