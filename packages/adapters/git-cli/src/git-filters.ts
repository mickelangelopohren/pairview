import type { GitConfig } from './git-environment.js';
import { runGit, splitNul, tryGitText } from './run-git.js';

const FILTER_SETTINGS = /^filter\..*\.(clean|smudge|process|required)$/i;
const NO_CONVERSION_VALUES = new Set(['unspecified', 'unset']);

const FILTER = 'filter';
const WORKING_ENCODING = 'working-tree-encoding';

export interface ConvertedPaths {
  readonly filteredPaths: ReadonlySet<string>;
  // Files that git turns into UTF-8 when committing.
  readonly encodedPaths: ReadonlySet<string>;
}

// Filters are commands that git runs on file contents. Git LFS, for example, writes inside .git.
export async function disableFilters(repoPath: string): Promise<GitConfig> {
  const output = await tryGitText(repoPath, [
    'config',
    '--null',
    '--name-only',
    '--get-regexp',
    '^filter\\.',
  ]);
  const names = output?.split('\0') ?? [];
  const settings = names.filter((name) => FILTER_SETTINGS.test(name));
  const overrides = settings.map((name) => [name, name.endsWith('.required') ? 'false' : '']);

  return Object.fromEntries(overrides) as GitConfig;
}

export async function findConvertedPaths(
  repoPath: string,
  paths: readonly string[],
): Promise<ConvertedPaths> {
  const input = paths.map((path) => `${path}\0`).join('');
  const args = ['check-attr', '-z', '--stdin', FILTER, WORKING_ENCODING];
  const output = await runGit(repoPath, args, { input });
  const fields = splitNul(output);

  const filteredPaths = new Set<string>();
  const encodedPaths = new Set<string>();

  for (let index = 0; index < fields.length; index += 3) {
    const [path = '', attribute = '', value = ''] = fields.slice(index, index + 3);

    if (NO_CONVERSION_VALUES.has(value)) continue;
    if (attribute === FILTER) filteredPaths.add(path);
    if (attribute === WORKING_ENCODING) encodedPaths.add(path);
  }

  return { filteredPaths, encodedPaths };
}
