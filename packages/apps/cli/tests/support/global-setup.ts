import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    readonly testProjectTemplate: string;
  }
}

// Ignores the computer's git settings, as the tests do.
const GIT_ENV = Object.freeze({
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
});

// Starting a process takes long on Windows, above all while every test worker starts at once.
// So git builds the test project once, before the tests, and each test copies it.
export function setup(project: TestProject): () => void {
  const parent = realpathSync.native(mkdtempSync(join(tmpdir(), 'pairview-template-')));
  const path = join(parent, 'project');
  mkdirSync(path);
  createProject(path);
  project.provide('testProjectTemplate', path);

  return () => {
    rmSync(parent, { recursive: true, force: true });
  };
}

// On the branch "feature", where cart.ts has an uncommitted change.
function createProject(path: string): void {
  runGit(path, ['init', '--quiet', '--initial-branch=main']);
  runGit(path, ['config', 'user.name', 'Test']);
  runGit(path, ['config', 'user.email', 'test@example.com']);
  writeFileSync(join(path, 'cart.ts'), 'one\ntwo\n');
  runGit(path, ['add', '--all']);
  runGit(path, ['commit', '--quiet', '--message', 'start']);
  runGit(path, ['switch', '--quiet', '--create', 'feature']);
  writeFileSync(join(path, 'cart.ts'), 'one\n2\n');
}

function runGit(path: string, args: readonly string[]): void {
  execFileSync('git', ['-C', path, ...args], { stdio: 'pipe', env: GIT_ENV });
}
