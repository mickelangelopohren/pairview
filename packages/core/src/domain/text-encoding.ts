// "ascii" is text without accents. It has the same bytes in UTF-8 and in older encodings.
export type TextEncoding = 'ascii' | 'utf-8' | 'utf-16' | 'older';

export function isNewEncoding(
  oldEncoding: TextEncoding | null,
  newEncoding: TextEncoding | null,
): boolean {
  if (oldEncoding === null || newEncoding === null) return false;
  if (oldEncoding === newEncoding) return false;

  const encodings = [oldEncoding, newEncoding];

  // The first accent of a file shows its encoding, it does not change it. Only UTF-16 is different.
  return !encodings.includes('ascii') || encodings.includes('utf-16');
}
