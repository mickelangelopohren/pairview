export interface Project {
  readonly name: string;
  readonly path: string;
  // Null when the project has no commits and no files, or git cannot read it.
  readonly lastEditedAt: Date | null;
  // Uncommitted files, or commits that are not on the default base.
  readonly hasChanges: boolean;
}

export interface ProjectRefs {
  readonly localBranches: readonly string[];
  readonly remoteBranches: readonly string[];
  readonly currentBranch: string | null;
  readonly defaultBase: string | null;
}
