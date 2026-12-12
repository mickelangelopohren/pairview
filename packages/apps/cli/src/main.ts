#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findConfigFolder } from './config-folder.js';
import { startMcpServer } from './mcp/start-mcp-server.js';
import { parseArguments, type WebArguments } from './parse-arguments.js';
import { RootFolder } from './root-folder.js';
import { SettingsFile } from './settings-file.js';
import { startApp, type RunningApp } from './start-app.js';
import { UserError } from './user-error.js';
import { UserSettings } from './user-settings.js';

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
  const databasePath = join(configFolder, 'pairview.db');

  if (args.command === 'mcp') {
    await runMcpServer(databasePath);

    return;
  }

  await runWebApp(args, configFolder, databasePath);
}

// stdout carries the MCP messages, so nothing else may be printed to it.
async function runMcpServer(databasePath: string): Promise<void> {
  const version = readVersion();
  const transport = new StdioServerTransport();

  await startMcpServer({ databasePath, version, transport });
}

async function runWebApp(
  args: WebArguments,
  configFolder: string,
  databasePath: string,
): Promise<void> {
  const settingsFile = new SettingsFile(join(configFolder, 'settings.json'));
  const rootFolder = RootFolder.open(args.rootDir, settingsFile);
  const userSettings = new UserSettings(settingsFile);
  const app = await startApp({
    rootFolder,
    userSettings,
    databasePath,
    port: args.port,
    webFolder: join(import.meta.dirname, 'web'),
  });

  closeOnExit(app);
  console.log(`Projects folder: ${rootFolder.path}`);
  console.log(`Pairview is running at ${app.url}`);
}

function readVersion(): string {
  const packageFile = new URL('../package.json', import.meta.url);
  const { version } = JSON.parse(readFileSync(packageFile, 'utf8')) as { version: string };

  return version;
}

function closeOnExit(app: RunningApp): void {
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => void app.close());
  }
}
