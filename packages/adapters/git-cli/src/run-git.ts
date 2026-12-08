import { execFile } from 'node:child_process';

export type GitConfig = Readonly<Record<string, string>>;

export interface RunGitOptions {
  readonly input?: string | Buffer;
  readonly config?: GitConfig;
}

// Inherited when Pairview is started from a git hook, these would point git at another repository.
const REPOSITORY_VARIABLES = new Set([
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_COMMON_DIR',
  'GIT_CONFIG_PARAMETERS',
  'GIT_DIR',
  'GIT_INDEX_FILE',
  'GIT_NAMESPACE',
  'GIT_OBJECT_DIRECTORY',
  'GIT_PREFIX',
  'GIT_WORK_TREE',
]);

const READ_ONLY_VARIABLES = Object.freeze({
  GIT_OPTIONAL_LOCKS: '0',
  GIT_NO_LAZY_FETCH: '1',
  GIT_TERMINAL_PROMPT: '0',
  LC_ALL: 'C',
});

const READ_ONLY_CONFIG: GitConfig = Object.freeze({
  'core.fsmonitor': 'false',
  'diff.autoRefreshIndex': 'false',
});

export class GitCommandError extends Error {
  constructor(args: readonly string[], stderr: Buffer, cause: unknown) {
    super(`git ${args.join(' ')} failed: ${stderr.toString().trim()}`, { cause });
    this.name = 'GitCommandError';
  }
}

export function runGit(
  repoPath: string,
  args: readonly string[],
  { input = '', config = {} }: RunGitOptions = {},
): Promise<Buffer> {
  const options = {
    encoding: 'buffer',
    env: createEnvironment({ ...READ_ONLY_CONFIG, ...config }),
    maxBuffer: Infinity,
  } as const;

  return new Promise((resolve, reject) => {
    const child = execFile('git', ['-C', repoPath, ...args], options, (error, stdout, stderr) => {
      if (error === null) resolve(stdout);
      else if (typeof error.code === 'number') reject(new GitCommandError(args, stderr, error));
      else reject(new Error('Could not run git', { cause: error }));
    });

    // When git exits before reading its input, the exit code already reports the failure.
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(input);
  });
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
): Promise<string | null> {
  try {
    return await runGitText(repoPath, args);
  } catch (error) {
    if (error instanceof GitCommandError) return null;
    throw error;
  }
}

export function splitNul(output: Buffer): readonly string[] {
  const entries = output.toString().split('\0');

  return entries.slice(0, -1);
}

function createEnvironment(config: GitConfig): NodeJS.ProcessEnv {
  const inherited = Object.entries(process.env).filter(([name]) => !REPOSITORY_VARIABLES.has(name));

  return {
    ...Object.fromEntries(inherited),
    ...READ_ONLY_VARIABLES,
    ...createConfigVariables(config),
  };
}

function createConfigVariables(config: GitConfig): Readonly<Record<string, string>> {
  const entries = Object.entries(config);
  const variables = entries.flatMap(([key, value], index) => [
    [`GIT_CONFIG_KEY_${String(index)}`, key],
    [`GIT_CONFIG_VALUE_${String(index)}`, value],
  ]);
  const count = String(entries.length);

  return { ...Object.fromEntries(variables), GIT_CONFIG_COUNT: count } as Record<string, string>;
}
