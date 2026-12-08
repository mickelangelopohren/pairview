import type { ChangedFiles, FileVersion } from '../../../src/index.js';

export const BASE_COMMIT = 'base-commit';

export function textFile(text: string): FileVersion {
  return { contentHash: `hash of ${text}`, text };
}

export function binaryFile(contentHash: string): FileVersion {
  return { contentHash, text: null };
}

export function changes(
  files: Readonly<Record<string, FileVersion | null>>,
  baseCommit = BASE_COMMIT,
): ChangedFiles {
  const entries = Object.entries(files);

  return { baseCommit, files: entries.map(([path, version]) => ({ path, version })) };
}

export const FIRST_CHANGES = changes({ 'src/cart.ts': textFile('first') });

export const LATER_CHANGES = changes({ 'src/cart.ts': textFile('later') });
