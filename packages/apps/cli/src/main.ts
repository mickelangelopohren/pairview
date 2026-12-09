#!/usr/bin/env node
import { join } from 'node:path';
import { findConfigFolder } from './config-folder.js';
import { parseArguments } from './parse-arguments.js';
import { RootFolder } from './root-folder.js';
import { startApp, type RunningApp } from './start-app.js';
import { UserError } from './user-error.js';

try {
  await run();
} catch (error) {
  if (!(error instanceof UserError)) throw error;

  console.error(error.message);
  process.exitCode = 1;
}

async function run(): Promise<void> {
  const args = parseArguments(process.argv.slice(2));
  const configFolder = findConfigFolder();
  const rootFolder = RootFolder.open(args.rootDir, join(configFolder, 'settings.json'));
  const databasePath = join(configFolder, 'pairview.db');
  const app = await startApp({
    rootFolder,
    databasePath,
    port: args.port,
    webFolder: join(import.meta.dirname, 'web'),
  });

  closeOnExit(app);
  console.log(`Projects folder: ${rootFolder.path}`);
  console.log(`Pairview is running at ${app.url}`);
}

function closeOnExit(app: RunningApp): void {
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => void app.close());
  }
}
