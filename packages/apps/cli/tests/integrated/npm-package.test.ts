import { readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { join } from 'node:path';
import { build, type Rolldown } from 'vite';
import { describe, expect, it } from 'vitest';

const CLI_FOLDER = join(import.meta.dirname, '../..');
const HOOK_COMMANDS = Object.freeze([
  'src/commands/run-wait.ts',
  'src/commands/run-session-start.ts',
]);
const SERVER_MODULES = Object.freeze(['/@modelcontextprotocol/', '/src/mcp/', '/src/server/']);

describe('npm package', () => {
  it('bundles every library, so the command imports only Node built-ins', async () => {
    const importedPackages = await findImportedPackages();

    expect(importedPackages).toEqual([]);
  });

  it.each(HOOK_COMMANDS)(
    'loads neither the MCP server nor the page server in %s',
    async (command) => {
      const loadedModules = await findModulesLoadedBy(command);
      const serverModules = loadedModules.filter((path) =>
        SERVER_MODULES.some((folder) => path.includes(folder)),
      );

      expect(loadedModules).not.toEqual([]);
      expect(serverModules).toEqual([]);
    },
  );

  it('asks npm to install no other package', () => {
    expect(readPackageManifest()).not.toHaveProperty('dependencies');
  });

  it('leaves highlight.js out of the page', async () => {
    const pageModules = await findPageModules();

    expect(pageModules.filter((path) => path.includes('/highlight.js/'))).toEqual([]);
  });
});

async function findImportedPackages(): Promise<string[]> {
  const chunks = await buildCommandChunks();
  const ownFiles = new Set(chunks.map((chunk) => chunk.fileName));
  const imports = chunks.flatMap((chunk) => [...chunk.imports, ...chunk.dynamicImports]);

  return imports.filter((path) => !isBuiltin(path) && !ownFiles.has(path));
}

// What a command loads is its own chunk and every chunk it imports, but not those it imports only
// when another command runs.
async function findModulesLoadedBy(command: string): Promise<string[]> {
  const chunks = await buildCommandChunks();
  const chunksByFile = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const commandPath = toForwardSlashes(join(CLI_FOLDER, command));
  const commandChunk = chunks.find(
    (chunk) => toForwardSlashes(chunk.facadeModuleId ?? '') === commandPath,
  );
  const loaded = new Set<Rolldown.OutputChunk>();
  const toVisit = commandChunk === undefined ? [] : [commandChunk];

  while (toVisit.length > 0) {
    const chunk = toVisit.pop();

    if (chunk === undefined || loaded.has(chunk)) continue;

    loaded.add(chunk);
    toVisit.push(...chunk.imports.flatMap((file) => chunksByFile.get(file) ?? []));
  }

  return [...loaded].flatMap((chunk) => chunk.moduleIds.map(toForwardSlashes));
}

function toForwardSlashes(path: string): string {
  return path.replaceAll('\\', '/');
}

async function buildCommandChunks(): Promise<Rolldown.OutputChunk[]> {
  const result = await build({
    root: CLI_FOLDER,
    configFile: join(CLI_FOLDER, 'vite.server.config.ts'),
    logLevel: 'silent',
    build: { write: false },
  });
  const { output } = result as Rolldown.RolldownOutput;

  return output.filter((file) => file.type === 'chunk');
}

async function findPageModules(): Promise<string[]> {
  const result = await build({
    configFile: join(CLI_FOLDER, 'vite.config.ts'),
    logLevel: 'silent',
    build: { write: false },
  });
  const { output } = result as Rolldown.RolldownOutput;
  const chunks = output.filter((file) => file.type === 'chunk');

  return chunks.flatMap((chunk) => chunk.moduleIds.map(toForwardSlashes));
}

function readPackageManifest(): Record<string, unknown> {
  const packageFile = readFileSync(join(CLI_FOLDER, 'package.json'), 'utf8');

  return JSON.parse(packageFile) as Record<string, unknown>;
}
