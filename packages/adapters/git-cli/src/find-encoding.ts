import type { FileVersion, TextEncoding } from '@pairview/core';
import { hashBlob } from './file-content.js';

const ONLY_ASCII = /^\p{ASCII}*$/u;
const BYTE_ORDER_MARK = '\ufeff';
const SHA256_LENGTH = 64;

// Only the text of a file is stored. The encoding is the one that gives the hash of its bytes.
export function findEncoding({ contentHash, text }: FileVersion): TextEncoding | null {
  if (text === null) return null;

  const algorithm = contentHash.length === SHA256_LENGTH ? 'sha256' : 'sha1';
  const hasHash = (bytes: Buffer): boolean => hashBlob(bytes, algorithm) === contentHash;

  if (hasHash(Buffer.from(text))) return ONLY_ASCII.test(text) ? 'ascii' : 'utf-8';

  const littleEndian = Buffer.from(BYTE_ORDER_MARK + text, 'utf16le');
  if (hasHash(littleEndian)) return 'utf-16';

  const bigEndian = littleEndian.swap16();

  return hasHash(bigEndian) ? 'utf-16' : 'older';
}
