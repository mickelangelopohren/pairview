import {
  recordAgentPid,
  type Listener,
  type Listening,
  type NotListening,
} from '../domain/listening.js';
import { fail, succeed, type Result } from '../domain/result.js';
import type { ListeningRepository } from '../ports/listening-repository.js';

export interface RecordAgentPidDependencies {
  readonly listenings: ListeningRepository;
}

export type RecordAgentPid = (listener: Listener) => Promise<Result<Listening, NotListening>>;

export function createRecordAgentPid({ listenings }: RecordAgentPidDependencies): RecordAgentPid {
  return async (listener) => {
    const current = await listenings.findActive(listener);
    if (current === null) return fail('not-listening');

    // Every waiter records the pid when it starts, so a write here when nothing changes would make
    // many waiters starting at once queue for the database's write lock.
    const isRecorded = recordAgentPid(current, listener).agentPid === current.agentPid;
    if (isRecorded) return succeed(current);

    const record = (listening: Listening) => succeed(recordAgentPid(listening, listener));

    return listenings.update(current.reviewId, record);
  };
}
