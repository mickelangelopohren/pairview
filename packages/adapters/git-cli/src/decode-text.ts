import { isUtf8 } from 'node:buffer';

const NUL = '\0';
const NEWLINE_BYTE = 0x0a;

const UTF16_LITTLE_ENDIAN = 'utf-16le';
const UTF16_BIG_ENDIAN = 'utf-16be';

// What older editors on Windows save. Latin-1 is part of it.
const OLD_WINDOWS_TEXT = new TextDecoder('windows-1252');

// Null when the bytes are not UTF-16 text, or only start like it.
export function decodeUtf16(bytes: Buffer): string | null {
  const encoding = findUtf16Encoding(bytes);

  if (encoding === null) return null;

  try {
    const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);

    return text.includes(NUL) ? null : text;
  } catch {
    return null;
  }
}

// An edit can leave a file with lines in both encodings, so each line is decoded by itself.
export function decodeText(bytes: Buffer): string {
  if (isUtf8(bytes)) return bytes.toString('utf8');

  return splitIntoLines(bytes).map(decodeLine).join('');
}

function decodeLine(line: Buffer): string {
  return isUtf8(line) ? line.toString('utf8') : OLD_WINDOWS_TEXT.decode(line);
}

function splitIntoLines(bytes: Buffer): readonly Buffer[] {
  const lines: Buffer[] = [];
  let start = 0;

  while (start < bytes.length) {
    const newline = bytes.indexOf(NEWLINE_BYTE, start);
    const end = newline === -1 ? bytes.length : newline + 1;

    lines.push(bytes.subarray(start, end));
    start = end;
  }

  return lines;
}

function findUtf16Encoding(bytes: Buffer): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return UTF16_LITTLE_ENDIAN;
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return UTF16_BIG_ENDIAN;

  return null;
}
