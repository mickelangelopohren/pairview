import type { Review } from '@pairview/core';

const DATE_FIELDS = new Set(['createdAt', 'updatedAt', 'startedAt', 'sentAt', 'endedAt']);

// Reviews saved before approvals existed have none. Allowing for that here needs no migration, so an
// older Pairview can still open the same database.
type StoredReview = Omit<Review, 'approval'> & Partial<Pick<Review, 'approval'>>;

export function serializeReview(review: Review): string {
  return JSON.stringify(review);
}

export function parseReview(json: string): Review {
  const stored = JSON.parse(json, reviveDate) as StoredReview;

  return { ...stored, approval: stored.approval ?? null };
}

function reviveDate(field: string, value: unknown): unknown {
  const isDate = DATE_FIELDS.has(field) && typeof value === 'string';

  return isDate ? new Date(value) : value;
}
