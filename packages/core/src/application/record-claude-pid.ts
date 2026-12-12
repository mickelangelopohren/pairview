import {
  recordClaudePid,
  type Listener,
  type Listening,
  type NotListening,
} from '../domain/listening.js';
import { fail, succeed, type Result } from '../domain/result.js';
import type { ListeningRepository } from '../ports/listening-repository.js';

export interface RecordClaudePidDependencies {
  readonly listenings: ListeningRepository;
}

export type RecordClaudePid = (listener: Listener) => Promise<Result<Listening, NotListening>>;

export function createRecordClaudePid({
  listenings,
}: RecordClaudePidDependencies): RecordClaudePid {
  return async (listener) => {
    const current = await listenings.findActive(listener);
    if (current === null) return fail('not-listening');

    const record = (listening: Listening) => succeed(recordClaudePid(listening, listener));

    return listenings.update(current.reviewId, record);
  };
}
