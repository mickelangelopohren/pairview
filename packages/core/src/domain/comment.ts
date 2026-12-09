export type DiffSide = 'old' | 'new';

export interface LineRange {
  readonly path: string;
  readonly side: DiffSide;
  readonly line: number;
  // The text of each commented line, starting at `line`.
  readonly codeLines: readonly string[];
}

export interface Comment extends LineRange {
  readonly id: string;
  readonly body: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export function isBlank(body: string): boolean {
  return body.trim() === '';
}

export function getLastLine({ line, codeLines }: LineRange): number {
  return line + codeLines.length - 1;
}

export function isOutdated(comment: Comment, currentLines: readonly string[]): boolean {
  const firstIndex = comment.line - 1;

  return comment.codeLines.some((text, offset) => text !== currentLines[firstIndex + offset]);
}
