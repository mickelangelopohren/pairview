import type { FileVersion } from '@pairview/core';
import { createHash } from 'node:crypto';

export const MAX_TEXT_BYTES = 2 * 1024 * 1024;

// Git uses the same rule: a file is binary when its first 8000 bytes contain a NUL byte.
const BINARY_CHECK_BYTES = 8000;

export function createFileVersion(contentHash: string, bytes: Buffer): FileVersion {
  const text = isBinary(bytes) ? null : bytes.toString('utf8');

  return { contentHash, text };
}

export function isBinary(bytes: Buffer): boolean {
  return bytes.subarray(0, BINARY_CHECK_BYTES).includes(0);
}

export function hashBlob(bytes: Buffer, algorithm: string): string {
  const header = `blob ${String(bytes.length)}\0`;

  return createHash(algorithm).update(header).update(bytes).digest('hex');
}
