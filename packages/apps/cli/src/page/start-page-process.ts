import { spawn } from 'node:child_process';

export interface PageProcess {
  readonly command: string;
  readonly args: readonly string[];
}

// The page outlives the agent's call, so it runs on its own, with no output tied to the caller.
export function startPageProcess({ command, args }: PageProcess): void {
  const child = spawn(command, args, { detached: true, stdio: 'ignore' });

  // A page that fails to start is found missing when its address never appears.
  child.once('error', () => undefined);
  child.unref();
}
