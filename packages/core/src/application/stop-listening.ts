import {
  stopListening,
  type Listener,
  type Listening,
  type NotListening,
} from '../domain/listening.js';
import { fail, succeed, type Result } from '../domain/result.js';
import type { Clock } from '../ports/clock.js';
import type { ListeningRepository } from '../ports/listening-repository.js';

export interface StopListeningDependencies {
  readonly listenings: ListeningRepository;
  readonly clock: Clock;
}

export type StopListening = (listener: Listener) => Promise<Result<Listening, NotListening>>;

// Only the session that listens can stop, so a waiter that reached its idle limit never stops
// the session that took the review over.
export function createStopListening({
  listenings,
  clock,
}: StopListeningDependencies): StopListening {
  return async (listener) => {
    const current = await listenings.findActive(listener);
    if (current === null) return fail('not-listening');

    const now = clock.now();
    const stop = (listening: Listening) => succeed(stopListening(listening, now));

    return listenings.update(current.reviewId, stop);
  };
}
