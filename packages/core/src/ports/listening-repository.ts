import type { Listener, Listening, NotListening } from '../domain/listening.js';
import type { Result } from '../domain/result.js';

// Each review has at most one listening, which save replaces. findActive finds the active
// listening of a session, by its id or by its agent's pid.
// Implementations must make update atomic, so that two waiters never deliver the same round.
export interface ListeningRepository {
  findByReview(reviewId: string): Promise<Listening | null>;
  findActive(listener: Listener): Promise<Listening | null>;
  save(listening: Listening): Promise<void>;
  update<Failure>(
    reviewId: string,
    change: (listening: Listening) => Result<Listening, Failure>,
  ): Promise<Result<Listening, Failure | NotListening>>;
}
