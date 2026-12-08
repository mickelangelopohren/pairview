import type { ProjectRefs } from '../domain/project.js';
import type { Result } from '../domain/result.js';
import type { GitPort, RepoNotFound } from '../ports/git-port.js';

export interface ListRefsDependencies {
  readonly git: GitPort;
}

export type ListRefs = (repoPath: string) => Promise<Result<ProjectRefs, RepoNotFound>>;

export function createListRefs({ git }: ListRefsDependencies): ListRefs {
  return (repoPath) => git.listRefs(repoPath);
}
