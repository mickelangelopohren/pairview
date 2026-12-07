import type { Comment } from './comment.js';

interface RoundDetails {
  readonly id: string;
  readonly number: number;
  readonly baseSnapshotId: string | null;
  readonly startedAt: Date;
  readonly comments: readonly Comment[];
}

export interface OpenRound extends RoundDetails {
  readonly status: 'open';
}

export interface SentRound extends RoundDetails {
  readonly status: 'sent';
  readonly snapshotId: string;
  readonly sentAt: Date;
}

export type Round = OpenRound | SentRound;
