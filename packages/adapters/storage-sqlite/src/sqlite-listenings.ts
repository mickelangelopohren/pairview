import {
  fail,
  type Listener,
  type Listening,
  type ListeningRepository,
  type NotListening,
  type Result,
} from '@pairview/core';
import type { DatabaseSync, SQLInputValue, SQLOutputValue } from 'node:sqlite';
import { runAsync } from './run-async.js';
import { runInTransaction } from './transaction.js';

const COLUMNS = 'review_id, session_id, claude_pid, started_at, stopped_at, delivered_round_ids';
const FIND_BY_REVIEW = `SELECT ${COLUMNS} FROM listenings WHERE review_id = ?`;
// A match on the session id comes first: a pid can be reused once its Claude has gone.
const FIND_ACTIVE = `
  SELECT ${COLUMNS} FROM listenings
  WHERE stopped_at IS NULL AND (session_id = ? OR claude_pid = ?)
  ORDER BY session_id = ? DESC, started_at DESC
  LIMIT 1`;
const SAVE = `
  INSERT INTO listenings (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT (review_id) DO UPDATE SET
    session_id = excluded.session_id,
    claude_pid = excluded.claude_pid,
    started_at = excluded.started_at,
    stopped_at = excluded.stopped_at,
    delivered_round_ids = excluded.delivered_round_ids`;

type Row = Record<string, SQLOutputValue>;

export class SqliteListenings implements ListeningRepository {
  constructor(private readonly database: DatabaseSync) {}

  findByReview(reviewId: string): Promise<Listening | null> {
    return runAsync(() => this.findOne(FIND_BY_REVIEW, reviewId));
  }

  findActive({ sessionId, claudePid }: Listener): Promise<Listening | null> {
    return runAsync(() => this.findOne(FIND_ACTIVE, sessionId, claudePid, sessionId));
  }

  save(listening: Listening): Promise<void> {
    return runAsync(() => {
      this.write(listening);
    });
  }

  update<Failure>(
    reviewId: string,
    change: (listening: Listening) => Result<Listening, Failure>,
  ): Promise<Result<Listening, Failure | NotListening>> {
    return runAsync(() =>
      runInTransaction(this.database, () => {
        const listening = this.findOne(FIND_BY_REVIEW, reviewId);

        if (listening === null) return fail('not-listening');

        const result = change(listening);

        if (result.ok) this.write(result.value);

        return result;
      }),
    );
  }

  private findOne(query: string, ...values: readonly SQLInputValue[]): Listening | null {
    const row = this.database.prepare(query).get(...values);

    if (row === undefined) return null;

    return readListening(row);
  }

  private write(listening: Listening): void {
    const { reviewId, sessionId, claudePid, startedAt, stoppedAt } = listening;
    const deliveredRoundIds = JSON.stringify(listening.deliveredRoundIds);
    const stoppedText = stoppedAt === null ? null : stoppedAt.toISOString();

    this.database
      .prepare(SAVE)
      .run(reviewId, sessionId, claudePid, startedAt.toISOString(), stoppedText, deliveredRoundIds);
  }
}

function readListening(row: Row): Listening {
  return {
    reviewId: String(row.review_id),
    sessionId: String(row.session_id),
    claudePid: row.claude_pid === null ? null : Number(row.claude_pid),
    startedAt: new Date(String(row.started_at)),
    stoppedAt: row.stopped_at === null ? null : new Date(String(row.stopped_at)),
    deliveredRoundIds: JSON.parse(String(row.delivered_round_ids)) as readonly string[],
  };
}
