import { describe, expect, it } from 'vitest';
import { decodeText, decodeUtf16 } from '../../src/decode-text.js';

const LAST_CODE_POINT = 0x2ffff;
// The characters of Windows-1252 from byte 0x80 on. A space stands for a byte that it does not use.
const OLD_WINDOWS_CHARACTERS =
  '€ ‚ƒ„…†‡ˆ‰Š‹Œ Ž  ‘’“”•–—˜™š›œ žŸ' +
  '\u00a0¡¢£¤¥¦§¨©ª«¬\u00ad®¯°±²³´µ¶·¸¹º»¼½¾¿' +
  'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ';
const OLD_WINDOWS_BYTES: ReadonlyMap<string, number> = new Map(
  Array.from(OLD_WINDOWS_CHARACTERS)
    .map((character, index): [string, number] => [character, 0x80 + index])
    .filter(([character]) => character !== ' '),
);
const WORDS =
  'ação não pão maçã avó avô você três é à índice saúde pingüim ÓRGÃO señor garçon œuvre Größe € “x”';

function listAccentedLetters(): readonly string[] {
  const letters: string[] = [];

  for (let codePoint = 0x80; codePoint <= LAST_CODE_POINT; codePoint++) {
    const character = String.fromCodePoint(codePoint);

    if (/\p{Script=Latin}/u.test(character) && /\p{Letter}/u.test(character)) {
      letters.push(character);
    }
  }

  return letters;
}

function encodeOldWindows(text: string): Buffer {
  return Buffer.from(
    Array.from(text, (character) => OLD_WINDOWS_BYTES.get(character) ?? character.charCodeAt(0)),
  );
}

function encodeUtf16(text: string): Buffer {
  return Buffer.from(`\ufeff${text}`, 'utf16le');
}

function encodeUtf16BigEndian(text: string): Buffer {
  return encodeUtf16(text).swap16();
}

const LETTERS = listAccentedLetters();
const ALL_LETTERS = LETTERS.join(' ');

describe('decodeText', () => {
  it('reads every accented letter in UTF-8, also with its accent apart', () => {
    const separateAccents = ALL_LETTERS.normalize('NFD');

    expect(LETTERS.length).toBeGreaterThan(1000);
    expect(decodeText(Buffer.from(ALL_LETTERS))).toBe(ALL_LETTERS);
    expect(decodeText(Buffer.from(separateAccents))).toBe(separateAccents);
  });

  it('reads every character of Windows-1252', () => {
    expect(OLD_WINDOWS_BYTES.size).toBe(123);

    for (const character of OLD_WINDOWS_BYTES.keys()) {
      const text = `a${character}b ${character}`;

      expect(decodeText(encodeOldWindows(text))).toBe(text);
    }
  });

  it('reads every word of a file in Windows-1252', () => {
    for (const word of WORDS.split(' ')) {
      expect(decodeText(encodeOldWindows(word))).toBe(word);
    }
  });

  it('reads a file with lines in both encodings', () => {
    const bytes = Buffer.concat([
      Buffer.from('coração\r\n'),
      encodeOldWindows('coração\r\n'),
      Buffer.from('é'),
    ]);

    expect(decodeText(bytes)).toBe('coração\r\ncoração\r\né');
  });

  it('keeps other scripts, emoji and empty files', () => {
    for (const text of ['日本語 Привет ελλάδα 🎉\n', '']) {
      expect(decodeText(Buffer.from(text))).toBe(text);
    }
  });
});

describe('decodeUtf16', () => {
  it('reads every accented letter in both byte orders', () => {
    expect(decodeUtf16(encodeUtf16(ALL_LETTERS))).toBe(ALL_LETTERS);
    expect(decodeUtf16(encodeUtf16BigEndian(ALL_LETTERS))).toBe(ALL_LETTERS);
  });

  it('refuses bytes that are not UTF-16 text', () => {
    const image = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]);
    const withNul = encodeUtf16('a\0b');
    const cutInHalf = encodeUtf16('olá').subarray(0, -1);

    expect(decodeUtf16(image)).toBeNull();
    expect(decodeUtf16(withNul)).toBeNull();
    expect(decodeUtf16(cutInHalf)).toBeNull();
  });
});
