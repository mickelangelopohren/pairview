import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';

export function createTempFolder(): string {
  // Only the native call spells a folder as git does on Windows: RUNNER~1 becomes runneradmin.
  const path = realpathSync.native(mkdtempSync(join(tmpdir(), 'pairview-')));

  onTestFinished(() => {
    rmSync(path, { recursive: true, force: true });
  });

  return path;
}

// A project on the branch "feature", where cart.ts has an uncommitted change.
export class TestProject {
  readonly path: string;

  constructor(rootDir: string, name: string) {
    this.path = join(rootDir, name);
    mkdirSync(this.path);

    this.git('init', '--quiet', '--initial-branch=main');
    this.git('config', 'user.name', 'Test');
    this.git('config', 'user.email', 'test@example.com');
    this.write('cart.ts', 'one\ntwo\n');
    this.git('add', '--all');
    this.git('commit', '--quiet', '--message', 'start');
    this.git('switch', '--quiet', '--create', 'feature');
    this.write('cart.ts', 'one\n2\n');
  }

  write(path: string, content: string): void {
    writeFileSync(join(this.path, path), content);
  }

  git(...args: readonly string[]): void {
    execFileSync('git', ['-C', this.path, ...args], { stdio: 'pipe' });
  }
}
