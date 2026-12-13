import {
  fail,
  REVIEW_STATUS,
  type Result,
  type Review,
  type ReviewNotFound,
  type ReviewRepository,
  type ReviewTarget,
} from '@pairview/core';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { parseReview, serializeReview } from './review-json.js';
import { runAsync } from './run-async.js';
import { runInTransaction } from './transaction.js';

const FIND_BY_ID = 'SELECT data FROM reviews WHERE id = ?';
const FIND_BY_REPO = 'SELECT data FROM reviews WHERE repo_path = ?';
const FIND_ACTIVE_BY_TARGET =
  'SELECT data FROM reviews WHERE repo_path = ? AND base_ref = ? AND head_ref = ? AND status = ?';
const HAS_ACTIVE = 'SELECT 1 FROM reviews WHERE status = ? LIMIT 1';
const INSERT =
  'INSERT INTO reviews (id, repo_path, base_ref, head_ref, data) VALUES (?, ?, ?, ?, ?)';
const UPDATE = 'UPDATE reviews SET data = ? WHERE id = ?';

export class SqliteReviews implements ReviewRepository {
  constructor(private readonly database: DatabaseSync) {}

  findById(reviewId: string): Promise<Review | null> {
    return runAsync(() => this.findOne(FIND_BY_ID, reviewId));
  }

  findByRepo(repoPath: string): Promise<readonly Review[]> {
    return runAsync(() => {
      const rows = this.database.prepare(FIND_BY_REPO).all(repoPath);

      return rows.map((row) => parseReview(String(row.data)));
    });
  }

  hasActive(): Promise<boolean> {
    return runAsync(() => {
      const row = this.database.prepare(HAS_ACTIVE).get(REVIEW_STATUS.active);

      return row !== undefined;
    });
  }

  findOrCreate(target: ReviewTarget, create: () => Review): Promise<Review> {
    return this.runAtomically(() => {
      const { repoPath, baseRef, headRef } = target;
      const activeStatus = REVIEW_STATUS.active;
      const activeReview = this.findOne(
        FIND_ACTIVE_BY_TARGET,
        repoPath,
        baseRef,
        headRef,
        activeStatus,
      );

      return activeReview ?? this.insert(create());
    });
  }

  update<Failure>(
    reviewId: string,
    change: (review: Review) => Result<Review, Failure>,
  ): Promise<Result<Review, Failure | ReviewNotFound>> {
    return this.runAtomically(() => {
      const review = this.findOne(FIND_BY_ID, reviewId);

      if (review === null) return fail('review-not-found');

      const result = change(review);

      if (result.ok) this.save(result.value);

      return result;
    });
  }

  private runAtomically<Value>(work: () => Value): Promise<Value> {
    return runAsync(() => runInTransaction(this.database, work));
  }

  private findOne(query: string, ...values: readonly SQLInputValue[]): Review | null {
    const row = this.database.prepare(query).get(...values);

    if (row === undefined) return null;

    return parseReview(String(row.data));
  }

  private insert(review: Review): Review {
    const { id, repoPath, baseRef, headRef } = review;
    const data = serializeReview(review);
    this.database.prepare(INSERT).run(id, repoPath, baseRef, headRef, data);

    return review;
  }

  private save(review: Review): void {
    const data = serializeReview(review);
    this.database.prepare(UPDATE).run(data, review.id);
  }
}
