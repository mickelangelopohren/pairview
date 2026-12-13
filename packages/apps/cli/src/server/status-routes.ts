import type { StatusResponse } from '@pairview/shared';
import type { HasOpenedReviewActive } from '../page/opened-reviews.js';
import type { Api } from './api.js';

const NOT_CLOSING: StatusResponse = Object.freeze({ closing: false });

// A page the user started never closes by itself, so it never reads the reviews.
export function registerStatusRoutes(
  api: Api,
  closesWhenReviewsEnd: boolean,
  hasOpenedReviewActive: HasOpenedReviewActive,
): void {
  api.get('/status', async (): Promise<StatusResponse> => {
    if (!closesWhenReviewsEnd) return NOT_CLOSING;

    const hasActive = await hasOpenedReviewActive();

    return { closing: !hasActive };
  });
}
