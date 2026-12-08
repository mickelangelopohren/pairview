# @pairview/git-cli

Reads local projects through the `git` command. Implements core's `GitPort`.

## Responsibility

- Find projects and list their branches.
- Read the files that differ from the base branch, including uncommitted ones when the head is the current branch.
- Read files as they were in a commit.

## Safety rules

- **Never changes git.** Only read-only commands run, with optional locks, fetching, file system monitors and filter commands turned off.
- **Never reads ignored files**, and never follows symbolic links.
- Runs `git` with an argument list, never through a shell.

## Limits

- Files over 2 MB, binary files and files that use a git filter (such as LFS) are tracked by hash only.
- Changes inside submodules are not shown.

## May depend on

`@pairview/core` and Node built-ins.
