import {
  startListening,
  stopListening,
  type Listener,
  type Listening,
} from '../domain/listening.js';
import { fail, succeed, type Result } from '../domain/result.js';
import { isEnded, type ReviewEnded } from '../domain/review.js';
import type { Clock } from '../ports/clock.js';
import type { ListeningRepository } from '../ports/listening-repository.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface StartListeningDependencies {
  readonly reviews: ReviewRepository;
  readonly listenings: ListeningRepository;
  readonly clock: Clock;
}

export interface StartListeningRequest {
  readonly reviewId: string;
  readonly listener: Listener;
}

export type StartListening = (
  request: StartListeningRequest,
) => Promise<Result<Listening, ReviewNotFound | ReviewEnded>>;

// A session listens to one review at a time, and a review to one session: starting takes over.
export function createStartListening(dependencies: StartListeningDependencies): StartListening {
  const { reviews, listenings, clock } = dependencies;

  return async ({ reviewId, listener }) => {
    const review = await reviews.findById(reviewId);
    if (review === null) return fail('review-not-found');

    if (isEnded(review)) return fail('review-ended');

    const now = clock.now();
    const current = await listenings.findActive(listener);
    const stop = (listening: Listening) => succeed(stopListening(listening, now));

    if (current !== null && current.reviewId !== reviewId) {
      await listenings.update(current.reviewId, stop);
    }

    const previous = await listenings.findByReview(reviewId);
    const listening = startListening(review, previous, listener, now);
    await listenings.save(listening);

    return succeed(listening);
  };
}
