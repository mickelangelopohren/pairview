import { execFile, type ChildProcess } from 'node:child_process';
import { promisify } from 'node:util';
import { createGitEnvironment, type GitConfig } from './git-environment.js';
import { GitUnavailableError } from './git-unavailable-error.js';

const execFileAsync = promisify(execFile);

export interface RunGitOptions {
  readonly input?: string | Buffer;
  readonly config?: GitConfig;
}

export class GitCommandError extends Error {
  constructor(args: readonly string[], cause: Error) {
    super(`git ${args.join(' ')} failed: ${cause.message}`, { cause });
    this.name = 'GitCommandError';
  }
}

export async function runGit(
  repoPath: string,
  args: readonly string[],
  { input = '', config = {} }: RunGitOptions = {},
): Promise<Buffer> {
  const env = createGitEnvironment(config);

  try {
    // Windows refuses a blocked program with an exception here, not with a rejection.
    const execution = execFileAsync('git', ['-C', repoPath, ...args], {
      encoding: 'buffer',
      env,
      maxBuffer: Infinity,
      // The page has no console, so on Windows each git command would open a window of its own.
      windowsHide: true,
    });
    sendInput(execution.child, input);
    const { stdout } = await execution;

    return stdout;
  } catch (error) {
    throw describeFailure(args, error);
  }
}

export async function runGitText(
  repoPath: string,
  args: readonly string[],
  options?: RunGitOptions,
): Promise<string> {
  const output = await runGit(repoPath, args, options);

  return output.toString().replace(/\n$/, '');
}

export async function tryGitText(
  repoPath: string,
  args: readonly string[],
  options?: RunGitOptions,
): Promise<string | null> {
  try {
    return await runGitText(repoPath, args, options);
  } catch (error) {
    if (error instanceof GitCommandError) return null;

    throw error;
  }
}

export function splitNul(output: Buffer): readonly string[] {
  const entries = output.toString().split('\0');

  return entries.slice(0, -1);
}

function sendInput(child: ChildProcess, input: string | Buffer): void {
  // When git exits before reading its input, the exit code already reports the failure.
  child.stdin?.on('error', () => undefined);
  child.stdin?.end(input);
}

function describeFailure(args: readonly string[], error: unknown): unknown {
  if (!(error instanceof Error)) return error;

  const isGitFailure = 'code' in error && typeof error.code === 'number';

  if (isGitFailure) return new GitCommandError(args, error);

  return isStartFailure(error) ? new GitUnavailableError(error) : error;
}

// Node names the call "spawn git" or "spawn".
function isStartFailure(error: Error): boolean {
  return 'syscall' in error && String(error.syscall).startsWith('spawn');
}
