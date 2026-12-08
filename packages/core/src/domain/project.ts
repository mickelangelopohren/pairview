export interface Project {
  readonly name: string;
  readonly path: string;
}

export interface ProjectRefs {
  readonly localBranches: readonly string[];
  readonly remoteBranches: readonly string[];
  readonly currentBranch: string | null;
  readonly defaultBase: string | null;
}
