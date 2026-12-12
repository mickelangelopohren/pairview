import type { Review } from '@pairview/core';

const DATE_FIELDS = new Set(['createdAt', 'updatedAt', 'startedAt', 'sentAt', 'endedAt']);

export function serializeReview(review: Review): string {
  return JSON.stringify(review);
}

export function parseReview(json: string): Review {
  return JSON.parse(json, reviveDate) as Review;
}

function reviveDate(field: string, value: unknown): unknown {
  const isDate = DATE_FIELDS.has(field) && typeof value === 'string';

  return isDate ? new Date(value) : value;
}
