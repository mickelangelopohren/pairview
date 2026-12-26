import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inject, onTestFinished } from 'vitest';

export function createTempFolder(): string {
  // Only the native call spells a folder as git does on Windows: RUNNER~1 becomes runneradmin.
  const path = realpathSync.native(mkdtempSync(join(tmpdir(), 'pairview-')));

  onTestFinished(() => {
    rmSync(path, { recursive: true, force: true });
  });

  return path;
}

// A copy of the project the global setup made: on the branch "feature", where cart.ts has an
// uncommitted change.
export class TestProject {
  readonly path: string;

  constructor(rootDir: string, name: string) {
    this.path = join(rootDir, name);
    cpSync(inject('testProjectTemplate'), this.path, { recursive: true });
  }

  write(path: string, content: string | Buffer): void {
    writeFileSync(join(this.path, path), content);
  }

  git(...args: readonly string[]): void {
    execFileSync('git', ['-C', this.path, ...args], { stdio: 'pipe' });
  }
}
