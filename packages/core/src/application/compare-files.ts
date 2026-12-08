import type { FileComparison } from '../domain/diff.js';
import type { FileVersion } from '../domain/file-version.js';
import type { Review } from '../domain/review.js';
import type { ChangedFiles } from '../domain/snapshot.js';
import type { GitPort } from '../ports/git-port.js';
import type { SnapshotStore } from '../ports/snapshot-store.js';
import type { LoadedReview } from './take-snapshot.js';

export type ComparisonMode = 'round' | 'full';

export interface CompareFilesDependencies {
  readonly git: GitPort;
  readonly snapshots: SnapshotStore;
}

interface ComparedStates {
  readonly oldState: ChangedFiles;
  readonly newState: ChangedFiles;
}

type FileVersions = ReadonlyMap<string, FileVersion | null>;

export async function compareAllFiles(
  dependencies: CompareFilesDependencies,
  loadedReview: LoadedReview,
  mode: ComparisonMode,
): Promise<readonly FileComparison[]> {
  const { review } = loadedReview;
  const states = await findComparedStates(dependencies, loadedReview, mode);
  const paths = listComparedPaths(review, states);
  const oldVersions = await readVersions(dependencies, review, states.oldState, paths);
  const newVersions = await readVersions(dependencies, review, states.newState, paths);

  return paths.map((path) => createComparison(path, oldVersions, newVersions));
}

export async function compareFile(
  dependencies: CompareFilesDependencies,
  loadedReview: LoadedReview,
  mode: ComparisonMode,
  path: string,
): Promise<FileComparison> {
  const { review } = loadedReview;
  const { oldState, newState } = await findComparedStates(dependencies, loadedReview, mode);
  const oldVersions = await readVersions(dependencies, review, oldState, [path]);
  const newVersions = await readVersions(dependencies, review, newState, [path]);

  return createComparison(path, oldVersions, newVersions);
}

async function findComparedStates(
  { snapshots }: CompareFilesDependencies,
  { review, snapshot }: LoadedReview,
  mode: ComparisonMode,
): Promise<ComparedStates> {
  const { baseSnapshotId } = review.openRound;
  const startsAtBaseBranch = mode === 'full' || baseSnapshotId === null;

  if (startsAtBaseBranch) {
    const baseBranch: ChangedFiles = { baseCommit: snapshot.baseCommit, files: [] };
    return { oldState: baseBranch, newState: snapshot };
  }

  const baseSnapshot = await snapshots.findById(baseSnapshotId);
  if (baseSnapshot === null) throw new Error(`Sent snapshot ${baseSnapshotId} is missing`);

  return { oldState: baseSnapshot, newState: snapshot };
}

function listComparedPaths(review: Review, states: ComparedStates): readonly string[] {
  const oldPaths = states.oldState.files.map((file) => file.path);
  const newPaths = states.newState.files.map((file) => file.path);
  const commentedPaths = review.openRound.comments.map((comment) => comment.path);
  const uniquePaths = new Set([...oldPaths, ...newPaths, ...commentedPaths]);

  return [...uniquePaths].sort();
}

// A file missing from the state had not changed, so its version is the one in the base commit.
async function readVersions(
  { git }: CompareFilesDependencies,
  { repoPath }: Review,
  { baseCommit, files }: ChangedFiles,
  paths: readonly string[],
): Promise<FileVersions> {
  const changedVersions = new Map(files.map((file) => [file.path, file.version]));
  const unchangedPaths = paths.filter((path) => !changedVersions.has(path));
  if (unchangedPaths.length === 0) return changedVersions;

  const unchangedVersions = await git.readFilesAtCommit({
    repoPath,
    commit: baseCommit,
    paths: unchangedPaths,
  });

  return new Map([...unchangedVersions, ...changedVersions]);
}

function createComparison(
  path: string,
  oldVersions: FileVersions,
  newVersions: FileVersions,
): FileComparison {
  const oldVersion = oldVersions.get(path) ?? null;
  const newVersion = newVersions.get(path) ?? null;

  return { path, oldVersion, newVersion };
}
