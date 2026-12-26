import { isBinary, type FileVersion } from './file-version.js';

export type DiffLine =
  | {
      readonly kind: 'context';
      readonly oldLine: number;
      readonly newLine: number;
      readonly text: string;
    }
  | { readonly kind: 'removed'; readonly oldLine: number; readonly text: string }
  | { readonly kind: 'added'; readonly newLine: number; readonly text: string };

export interface Hunk {
  readonly lines: readonly DiffLine[];
}

export type FileStatus = 'added' | 'modified' | 'deleted' | 'unchanged';

export interface FileComparison {
  readonly path: string;
  readonly oldVersion: FileVersion | null;
  readonly newVersion: FileVersion | null;
}

export function getFileStatus({ oldVersion, newVersion }: FileComparison): FileStatus {
  if (oldVersion?.contentHash === newVersion?.contentHash) return 'unchanged';
  if (oldVersion === null) return 'added';
  if (newVersion === null) return 'deleted';
  return 'modified';
}

export function existed({ oldVersion, newVersion }: FileComparison): boolean {
  return oldVersion !== null || newVersion !== null;
}

// The bytes changed, but they still say the same text.
export function hasOnlyNewEncoding({ oldVersion, newVersion }: FileComparison): boolean {
  if (oldVersion === null || newVersion === null) return false;
  if (oldVersion.contentHash === newVersion.contentHash) return false;

  return oldVersion.text !== null && oldVersion.text === newVersion.text;
}

export function hasBinaryVersion({ oldVersion, newVersion }: FileComparison): boolean {
  return isBinary(oldVersion) || isBinary(newVersion);
}
