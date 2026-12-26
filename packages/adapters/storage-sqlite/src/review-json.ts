import type { Comment, LineRange, Review } from '@pairview/core';

const DATE_FIELDS = new Set(['createdAt', 'updatedAt', 'startedAt', 'sentAt', 'endedAt']);

const WHOLE_FILE_AS_LINES: Pick<LineRange, 'side' | 'line' | 'codeLines'> = Object.freeze({
  side: 'new',
  line: 1,
  codeLines: ['(This comment is about the whole file, not a line.)'],
});

// Reviews saved before approvals existed have none. Allowing for that here needs no migration, so an
// older Pairview can still open the same database.
type StoredReview = Omit<Review, 'approval'> & Partial<Pick<Review, 'approval'>>;

export function serializeReview(review: Review): string {
  return JSON.stringify(changeComments(review, describeWholeFile));
}

export function parseReview(json: string): Review {
  const stored = JSON.parse(json, reviveDate) as StoredReview;

  return changeComments({ ...stored, approval: stored.approval ?? null }, readWholeFile);
}

function changeComments(review: Review, change: (comment: Comment) => Comment): Review {
  const { openRound, sentRounds } = review;

  return {
    ...review,
    openRound: { ...openRound, comments: openRound.comments.map(change) },
    sentRounds: sentRounds.map((round) => ({ ...round, comments: round.comments.map(change) })),
  };
}

// Pairview 0.3.2 and older know only comments on lines, and fail on any other. So a comment on a
// whole file is stored as one on line 1, with a note where its code would be.
function describeWholeFile(comment: Comment): Comment {
  return comment.wholeFile ? { ...comment, ...WHOLE_FILE_AS_LINES } : comment;
}

function readWholeFile(comment: Comment): Comment {
  if (!comment.wholeFile) return comment;

  const { id, path, wholeFile, body, createdAt, updatedAt } = comment;

  return { id, path, wholeFile, body, createdAt, updatedAt };
}

function reviveDate(field: string, value: unknown): unknown {
  const isDate = DATE_FIELDS.has(field) && typeof value === 'string';

  return isDate ? new Date(value) : value;
}
