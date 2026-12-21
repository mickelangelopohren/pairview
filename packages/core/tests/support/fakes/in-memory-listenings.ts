import {
  fail,
  type Listener,
  type Listening,
  type ListeningRepository,
  type NotListening,
  type Result,
} from '../../../src/index.js';
import { isListenedBy } from '../../../src/domain/listening.js';

export class InMemoryListenings implements ListeningRepository {
  private readonly listenings = new Map<string, Listening>();
  // Each update stands for a write that takes the database's write lock.
  updateCount = 0;

  get all(): readonly Listening[] {
    return [...this.listenings.values()];
  }

  findByReview(reviewId: string): Promise<Listening | null> {
    return Promise.resolve(this.listenings.get(reviewId) ?? null);
  }

  findActive(listener: Listener): Promise<Listening | null> {
    const listening = this.all.find((candidate) => isListenedBy(candidate, listener));

    return Promise.resolve(listening ?? null);
  }

  save(listening: Listening): Promise<void> {
    this.listenings.set(listening.reviewId, listening);

    return Promise.resolve();
  }

  update<Failure>(
    reviewId: string,
    change: (listening: Listening) => Result<Listening, Failure>,
  ): Promise<Result<Listening, Failure | NotListening>> {
    this.updateCount += 1;
    const listening = this.listenings.get(reviewId);
    if (listening === undefined) return Promise.resolve(fail('not-listening'));

    const result = change(listening);
    if (result.ok) this.listenings.set(reviewId, result.value);

    return Promise.resolve(result);
  }
}
