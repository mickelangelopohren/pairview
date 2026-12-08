export interface FileVersion {
  readonly contentHash: string;
  // Binary files have no text to show or compare, so their text is null.
  readonly text: string | null;
}

export function splitLines(version: FileVersion | null): readonly string[] {
  const text = version?.text ?? '';
  if (text === '') return [];

  const withoutFinalNewline = text.endsWith('\n') ? text.slice(0, -1) : text;
  return withoutFinalNewline.split('\n');
}

export function isBinary(version: FileVersion | null): boolean {
  return version?.text === null;
}
