import type { FileVersion } from '@pairview/core';
import { createHash } from 'node:crypto';
import { decodeText, decodeUtf16 } from './decode-text.js';

export const MAX_TEXT_BYTES = 2 * 1024 * 1024;

// Git uses the same rule: a file is binary when its first 8000 bytes contain a NUL byte.
const BINARY_CHECK_BYTES = 8000;

export function createFileVersion(contentHash: string, bytes: Buffer): FileVersion {
  return { contentHash, text: readText(bytes) };
}

// UTF-16 comes first: most of it has NUL bytes, so it would count as binary.
export function readText(bytes: Buffer): string | null {
  const utf16Text = decodeUtf16(bytes);

  if (utf16Text !== null) return utf16Text;

  return isBinary(bytes) ? null : decodeText(bytes);
}

export function isBinary(bytes: Buffer): boolean {
  return bytes.subarray(0, BINARY_CHECK_BYTES).includes(0);
}

export function hashBlob(bytes: Buffer, algorithm: string): string {
  const header = `blob ${String(bytes.length)}\0`;

  return createHash(algorithm).update(header).update(bytes).digest('hex');
}
