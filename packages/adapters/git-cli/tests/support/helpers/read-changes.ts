import type { ChangedFiles, Result } from '@pairview/core';
import { GitCli } from '../../../src/index.js';
import type { TempRepo } from './temp-repo.js';

export function expectSuccess<Value>(result: Result<Value, string>): Value {
  if (!result.ok) throw new Error(`Expected success but failed with "${result.error}"`);

  return result.value;
}

export async function readChanges(
  repo: TempRepo,
  baseRef = 'main',
  headRef = 'feature',
): Promise<ChangedFiles> {
  const target = { repoPath: repo.path, baseRef, headRef };

  return expectSuccess(await new GitCli().readChangedFiles(target));
}

export async function readTexts(
  repo: TempRepo,
  headRef = 'feature',
): Promise<Readonly<Record<string, string | null>>> {
  const { files } = await readChanges(repo, 'main', headRef);
  const texts = files.map(({ path, version }) => [path, version?.text ?? null]);

  return Object.fromEntries(texts) as Record<string, string | null>;
}
