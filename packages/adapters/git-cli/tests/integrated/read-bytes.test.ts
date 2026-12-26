import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GitCli } from '../../src/index.js';
import { MAX_BYTES } from '../../src/read-bytes.js';
import { IS_WINDOWS } from '../support/helpers/platform.js';
import { createTempFolder, TempRepo } from '../support/helpers/temp-repo.js';

const OLD_IMAGE = Buffer.from([137, 80, 0, 13, 10, 1]);
const NEW_IMAGE = Buffer.from([137, 80, 0, 13, 10, 2]);
const path = 'images/logo.png';

function readBytes(repo: TempRepo, contentHash: string): Promise<Uint8Array | null> {
  return new GitCli().readBytes({ repoPath: repo.path, path, contentHash });
}

function hashFile(repo: TempRepo): string {
  return repo.git('hash-object', '--no-filters', path);
}

describe('readBytes', () => {
  it('reads a committed version after the file changed', async () => {
    const repo = new TempRepo();
    repo.commit({ [path]: OLD_IMAGE });
    const hash = hashFile(repo);
    repo.write({ [path]: NEW_IMAGE });

    expect(await readBytes(repo, hash)).toEqual(OLD_IMAGE);
  });

  it('reads a version that was never committed, while the file has it', async () => {
    const repo = new TempRepo();
    repo.write({ [path]: OLD_IMAGE });
    const hash = hashFile(repo);

    expect(await readBytes(repo, hash)).toEqual(OLD_IMAGE);
  });

  it('finds nothing once an uncommitted version was replaced or deleted', async () => {
    const repo = new TempRepo();
    repo.write({ [path]: OLD_IMAGE });
    const hash = hashFile(repo);

    repo.write({ [path]: NEW_IMAGE });
    expect(await readBytes(repo, hash)).toBeNull();

    repo.remove('images');
    expect(await readBytes(repo, hash)).toBeNull();
  });

  it('reads a project whose hashes are SHA-256', async () => {
    const repo = new TempRepo(createTempFolder(), 'sha256');
    repo.write({ [path]: OLD_IMAGE });

    expect(await readBytes(repo, hashFile(repo))).toEqual(OLD_IMAGE);
  });

  it('reads no file that is too large, committed or not', async () => {
    const repo = new TempRepo();
    repo.write({ [path]: Buffer.alloc(MAX_BYTES + 1) });
    const hash = hashFile(repo);

    expect(await readBytes(repo, hash)).toBeNull();

    repo.commit();
    expect(await readBytes(repo, hash)).toBeNull();
  });

  it.skipIf(IS_WINDOWS)('never follows a link', async () => {
    const outside = join(createTempFolder(), 'secret.png');
    writeFileSync(outside, OLD_IMAGE);
    const repo = new TempRepo();
    const hash = repo.git('hash-object', '--no-filters', outside);
    repo.write({ 'images/other.png': NEW_IMAGE });
    repo.link(path, outside);

    expect(await readBytes(repo, hash)).toBeNull();
  });
});
