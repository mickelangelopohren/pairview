import { readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { join } from 'node:path';
import { build, type Rolldown } from 'vite';
import { describe, expect, it } from 'vitest';

const CLI_FOLDER = join(import.meta.dirname, '../..');

describe('npm package', () => {
  it('bundles every library, so the command imports only Node built-ins', async () => {
    const importedPackages = await findImportedPackages();

    expect(importedPackages).toEqual([]);
  });

  it('asks npm to install no other package', () => {
    expect(readPackageManifest()).not.toHaveProperty('dependencies');
  });

  it('leaves highlight.js out of the page', async () => {
    const pageModules = await findPageModules();

    expect(pageModules.filter((path) => path.includes('/highlight.js/'))).toEqual([]);
  });
});

async function findImportedPackages(): Promise<string[]> {
  const result = await build({
    root: CLI_FOLDER,
    configFile: join(CLI_FOLDER, 'vite.server.config.ts'),
    logLevel: 'silent',
    build: { write: false },
  });
  const { output } = result as Rolldown.RolldownOutput;
  const chunks = output.filter((file) => file.type === 'chunk');
  const ownFiles = new Set(chunks.map((chunk) => chunk.fileName));
  const imports = chunks.flatMap((chunk) => [...chunk.imports, ...chunk.dynamicImports]);

  return imports.filter((path) => !isBuiltin(path) && !ownFiles.has(path));
}

async function findPageModules(): Promise<string[]> {
  const result = await build({
    configFile: join(CLI_FOLDER, 'vite.config.ts'),
    logLevel: 'silent',
    build: { write: false },
  });
  const { output } = result as Rolldown.RolldownOutput;
  const chunks = output.filter((file) => file.type === 'chunk');

  return chunks.flatMap((chunk) => chunk.moduleIds.map((path) => path.replaceAll('\\', '/')));
}

function readPackageManifest(): Record<string, unknown> {
  const packageFile = readFileSync(join(CLI_FOLDER, 'package.json'), 'utf8');

  return JSON.parse(packageFile) as Record<string, unknown>;
}
