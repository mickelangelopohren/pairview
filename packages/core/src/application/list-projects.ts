import type { Project } from '../domain/project.js';
import type { Result } from '../domain/result.js';
import type { GitPort, RootNotFound } from '../ports/git-port.js';

export interface ListProjectsDependencies {
  readonly git: GitPort;
}

export type ListProjects = (rootDir: string) => Promise<Result<readonly Project[], RootNotFound>>;

export function createListProjects({ git }: ListProjectsDependencies): ListProjects {
  return (rootDir) => git.findProjects(rootDir);
}
