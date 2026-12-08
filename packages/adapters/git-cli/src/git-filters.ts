import type { GitConfig } from './git-environment.js';
import { runGit, splitNul, tryGitText } from './run-git.js';

const FILTER_SETTINGS = /^filter\..*\.(clean|smudge|process|required)$/i;
const NO_FILTER_VALUES = new Set(['unspecified', 'unset']);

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

export async function findFilteredPaths(
  repoPath: string,
  paths: readonly string[],
): Promise<ReadonlySet<string>> {
  const input = paths.map((path) => `${path}\0`).join('');
  const output = await runGit(repoPath, ['check-attr', '-z', '--stdin', 'filter'], { input });
  const fields = splitNul(output);

  const filteredPaths = new Set<string>();

  for (let index = 0; index < fields.length; index += 3) {
    const path = fields[index] ?? '';
    const value = fields[index + 2] ?? '';

    if (!NO_FILTER_VALUES.has(value)) filteredPaths.add(path);
  }

  return filteredPaths;
}
