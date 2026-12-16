import { PageAddresses } from '../../../src/page/page-addresses.js';

interface OpenOptions {
  readonly ownPid?: number;
  readonly isRunning?: (pid: number) => boolean;
}

const SOME_PID = 3001;

// Every page counts as running, unless the test says otherwise: their pids are made up.
export function openPageAddresses(folder: string, options: OpenOptions = {}): PageAddresses {
  const { ownPid = SOME_PID, isRunning = () => true } = options;

  return new PageAddresses({ folder, ownPid, isRunning });
}
