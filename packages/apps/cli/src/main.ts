#!/usr/bin/env node
import { join } from 'node:path';
import { findConfigFolder } from './config-folder.js';
import { parseArguments } from './parse-arguments.js';
import { UserError } from './user-error.js';

// Each command imports its own code when it runs, so the hooks Claude Code runs after every turn do
// not load the web server or the MCP server.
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
    const { runMcpServer } = await import('./commands/run-mcp-server.js');
    await runMcpServer(configFolder, databasePath);

    return;
  }

  if (args.command === 'wait') {
    const { runWait } = await import('./commands/run-wait.js');
    await runWait(args, configFolder, databasePath);

    return;
  }

  if (args.command === 'session-start') {
    const { runSessionStart } = await import('./commands/run-session-start.js');
    await runSessionStart(configFolder);

    return;
  }

  const { runWebApp } = await import('./commands/run-web-app.js');
  await runWebApp(args, configFolder, databasePath);
}
