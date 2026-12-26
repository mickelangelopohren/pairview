import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { onTestFinished } from 'vitest';

export const TOUCHED_AT = new Date('2030-01-01');

type Files = Readonly<Record<string, string | Buffer>>;

export function createTempFolder(): string {
  // Only the native call spells a folder as git does on Windows: RUNNER~1 becomes runneradmin.
  const path = realpathSync.native(mkdtempSync(join(tmpdir(), 'pairview-')));
  onTestFinished(() => {
    rmSync(path, { recursive: true, force: true });
  });

  return path;
}

export class TempRepo {
  constructor(
    readonly path = createTempFolder(),
    hashes: 'sha1' | 'sha256' = 'sha1',
  ) {
    this.git('init', '--quiet', '--initial-branch=main', `--object-format=${hashes}`);
    this.git('config', 'user.name', 'Test');
    this.git('config', 'user.email', 'test@example.com');
  }

  git(...args: readonly string[]): string {
    const output = execFileSync('git', ['-C', this.path, ...args], { stdio: 'pipe' });

    return output.toString().trim();
  }

  write(files: Files): void {
    for (const [path, content] of Object.entries(files)) {
      const absolutePath = join(this.path, path);
      mkdirSync(dirname(absolutePath), { recursive: true });
      writeFileSync(absolutePath, content);
    }
  }

  remove(path: string): void {
    rmSync(join(this.path, path), { recursive: true });
  }

  link(path: string, target: string): void {
    symlinkSync(target, join(this.path, path));
  }

  makeExecutable(path: string): void {
    chmodSync(join(this.path, path), 0o755);
  }

  touch(path: string): void {
    utimesSync(join(this.path, path), TOUCHED_AT, TOUCHED_AT);
  }

  commit(files: Files = {}): string {
    this.write(files);
    this.git('add', '--all');
    this.git('commit', '--quiet', '--allow-empty', '--message', 'change');

    return this.git('rev-parse', 'HEAD');
  }

  fingerprintGitFolder(): readonly string[] {
    return fingerprint(join(this.path, '.git'));
  }
}

function fingerprint(folder: string): readonly string[] {
  const paths = readdirSync(folder, { recursive: true, encoding: 'utf8' }).sort();

  return paths.map((path) => {
    const absolutePath = join(folder, path);
    const stats = lstatSync(absolutePath);
    const content = stats.isFile() ? readFileSync(absolutePath) : '';
    const hash = createHash('sha256').update(content).digest('hex');

    return `${path} ${String(stats.mtimeMs)} ${hash}`;
  });
}
