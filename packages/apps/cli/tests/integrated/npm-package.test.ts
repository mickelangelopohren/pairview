import { readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { join } from 'node:path';
import { build, type Rolldown } from 'vite';
import { describe, expect, it } from 'vitest';

const CLI_FOLDER = join(import.meta.dirname, '../..');

describe('npm package', () => {
  it('lists exactly the libraries that the bundled command imports', async () => {
    const importedPackages = await findImportedPackages();

    expect(importedPackages).toEqual(readDependencies());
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
  const libraries = imports.filter((path) => !isBuiltin(path) && !ownFiles.has(path));

  return [...new Set(libraries.map(findPackageName))].sort();
}

function findPackageName(importPath: string): string {
  const nameParts = importPath.startsWith('@') ? 2 : 1;

  return importPath.split('/').slice(0, nameParts).join('/');
}

function readDependencies(): string[] {
  const packageFile = readFileSync(join(CLI_FOLDER, 'package.json'), 'utf8');
  const { dependencies } = JSON.parse(packageFile) as { dependencies: Record<string, string> };

  return Object.keys(dependencies).sort();
}
