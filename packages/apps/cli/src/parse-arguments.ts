import { parseArgs } from 'node:util';
import { UserError } from './user-error.js';

const DEFAULT_PORT = 4870;
const MAX_PORT = 65535;

export interface CliArguments {
  readonly rootDir: string | null;
  readonly port: number;
}

export function parseArguments(args: readonly string[]): CliArguments {
  const { positionals, values } = readArguments(args);

  if (positionals.length > 1) throw new UserError('Choose only one projects folder.');

  const [rootDir = null] = positionals;

  return { rootDir, port: parsePort(values.port) };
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
