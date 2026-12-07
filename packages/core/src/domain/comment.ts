export type DiffSide = 'old' | 'new';

export interface LineRef {
  readonly path: string;
  readonly side: DiffSide;
  readonly line: number;
}

export interface Comment extends LineRef {
  readonly id: string;
  readonly codeLine: string;
  readonly body: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export function isBlank(body: string): boolean {
  return body.trim() === '';
}

export function isOutdated(comment: Comment, currentCodeLine: string | undefined): boolean {
  return comment.codeLine !== currentCodeLine;
}
