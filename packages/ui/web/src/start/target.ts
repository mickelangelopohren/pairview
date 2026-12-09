import type { OpenReviewBody } from '@pairview/shared';

export interface Target extends OpenReviewBody {
  readonly projectName: string;
}
