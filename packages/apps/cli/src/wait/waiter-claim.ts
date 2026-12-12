import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OWNER_ONLY_FOLDER = 0o700;

// One waiter per agent session. The Stop hook starts a waiter after every turn, so a new one takes
// the claim and the old one sees that and exits. No waiter signals another: a pid in the file may
// belong to an unrelated process by then.
export class WaiterClaim {
  private readonly path: string;

  constructor(
    private readonly folder: string,
    key: string,
    private readonly ownPid: number,
  ) {
    this.path = join(folder, key);
  }

  claim(): void {
    mkdirSync(this.folder, { recursive: true, mode: OWNER_ONLY_FOLDER });
    writeFileSync(this.path, String(this.ownPid));
  }

  isHeld(): boolean {
    return this.readHolder() === this.ownPid;
  }

  release(): void {
    if (this.isHeld()) rmSync(this.path, { force: true });
  }

  private readHolder(): number | null {
    try {
      return Number(readFileSync(this.path, 'utf8'));
    } catch {
      return null;
    }
  }
}
