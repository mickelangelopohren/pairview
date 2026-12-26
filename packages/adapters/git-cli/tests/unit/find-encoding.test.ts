import type { TextEncoding } from '@pairview/core';
import { describe, expect, it } from 'vitest';
import { createFileVersion, hashBlob } from '../../src/file-content.js';
import { findEncoding } from '../../src/find-encoding.js';

const TEXT = 'olá, coração\n';
const UTF16 = Buffer.from(`\ufeff${TEXT}`, 'utf16le');

const FILES: readonly [string, Buffer, TextEncoding | null][] = [
  ['text without accents', Buffer.from('ola\n'), 'ascii'],
  ['an empty file', Buffer.alloc(0), 'ascii'],
  ['UTF-8', Buffer.from(TEXT), 'utf-8'],
  ['UTF-8 with a mark', Buffer.from(`\ufeff${TEXT}`), 'utf-8'],
  ['UTF-16', UTF16, 'utf-16'],
  ['UTF-16 in the other byte order', Buffer.from(UTF16).swap16(), 'utf-16'],
  ['Windows-1252', Buffer.from(TEXT, 'latin1'), 'older'],
  ['a mix', Buffer.concat([Buffer.from(TEXT), Buffer.from(TEXT, 'latin1')]), 'older'],
  ['an image', Buffer.from([0x89, 0x50, 0, 0]), null],
];

describe('findEncoding', () => {
  it.each(FILES)('finds the encoding of %s', (_, bytes, encoding) => {
    for (const algorithm of ['sha1', 'sha256']) {
      const version = createFileVersion(hashBlob(bytes, algorithm), bytes);

      expect(findEncoding(version)).toBe(encoding);
    }
  });

  it('finds the encoding of a text that was stored broken', () => {
    const contentHash = hashBlob(Buffer.from(TEXT, 'latin1'), 'sha1');

    expect(findEncoding({ contentHash, text: 'ol\ufffd, cora\ufffd\ufffdo\n' })).toBe('older');
  });
});
