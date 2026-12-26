export type DiffSide = 'old' | 'new';

export interface LineRange {
  readonly path: string;
  readonly wholeFile?: false;
  readonly side: DiffSide;
  readonly line: number;
  // The text of each commented line, starting at `line`.
  readonly codeLines: readonly string[];
}

// For what is not about some lines, and for files that have none, such as images.
export interface WholeFile {
  readonly path: string;
  readonly wholeFile: true;
}

export type CommentPlace = LineRange | WholeFile;

export interface CommentText {
  readonly id: string;
  readonly body: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export type LineComment = LineRange & CommentText;
export type WholeFileComment = WholeFile & CommentText;
export type Comment = LineComment | WholeFileComment;

export function isBlank(body: string): boolean {
  return body.trim() === '';
}

export function getLastLine({ line, codeLines }: LineRange): number {
  return line + codeLines.length - 1;
}

export function isOutdated(comment: LineComment, currentLines: readonly string[]): boolean {
  const firstIndex = comment.line - 1;

  return comment.codeLines.some((text, offset) => text !== currentLines[firstIndex + offset]);
}
