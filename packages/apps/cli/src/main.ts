#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { readFileSync } from 'node:fs';
import { text as readStream } from 'node:stream/consumers';
import { join } from 'node:path';
import { findConfigFolder } from './config-folder.js';
import { AgentSessions } from './hooks/agent-sessions.js';
import { readAgentPid, readHookInput } from './hooks/hook-input.js';
import { recordSessionStart } from './hooks/record-session-start.js';
import { startMcpServer } from './mcp/start-mcp-server.js';
import { listBrowserCommands } from './page/open-in-browser.js';
import { createOpenReview } from './page/open-review.js';
import { PageAddresses } from './page/page-addresses.js';
import { presentPage } from './page/present-page.js';
import { startPageProcess, type PageProcess } from './page/start-page-process.js';
import { parseArguments, type WaitArguments, type WebArguments } from './parse-arguments.js';
import { isProcessRunning } from './process-running.js';
import { RootFolder } from './root-folder.js';
import { SettingsFile } from './settings-file.js';
import { startApp, type RunningApp, type StartedForReview } from './start-app.js';
import { UserError } from './user-error.js';
import { UserSettings } from './user-settings.js';
import { runWaiter } from './wait/run-waiter.js';
import { describeOutcome } from './wait/waiter-messages.js';

const MS_PER_MINUTE = 60_000;
const POLL_MS = 1000;
const PAGES_FOLDER = 'pages';
const AGENT_SESSIONS_FOLDER = 'agent-sessions';
// Long enough for the page to say it is closing.
const REVIEWS_END_LIMITS = Object.freeze({ checkMs: 1000, graceMs: 5000 });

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
    await runMcpServer(configFolder, databasePath);

    return;
  }

  if (args.command === 'wait') {
    await runWait(args, configFolder, databasePath);

    return;
  }

  if (args.command === 'session-start') {
    await runSessionStart(configFolder);

    return;
  }

  await runWebApp(args, configFolder, databasePath);
}

// stdout carries the MCP messages, so nothing else may be printed to it.
async function runMcpServer(configFolder: string, databasePath: string): Promise<void> {
  const version = readVersion();
  const transport = new StdioServerTransport();
  const settingsFile = new SettingsFile(join(configFolder, 'settings.json'));
  const userSettings = new UserSettings(settingsFile);
  const sessionId = readSessionId(process.env.CLAUDE_CODE_SESSION_ID);
  const agentSessions = openAgentSessions(configFolder);
  const findAgentPid = (id: string): number | null => agentSessions.findAgentPid(id);
  const pageAddresses = openPageAddresses(configFolder);
  const browserCommands = listBrowserCommands(process.env.BROWSER, process.platform);
  const startPage = (reviewId: string): void => {
    startPageProcess(findOwnPageProcess(reviewId));
  };
  const openReview = createOpenReview({ pageAddresses, browserCommands, startPage });

  await startMcpServer({
    databasePath,
    version,
    transport,
    sessionId,
    findAgentPid,
    userSettings,
    openReview,
  });
}

// The page runs from this same script, so it is always the same version as this server. It stops
// once the reviews it has shown have ended, since it was started for one.
function findOwnPageProcess(reviewId: string): PageProcess {
  const args = [process.argv[1] ?? '', '--for-review', reviewId];

  return { command: process.execPath, args };
}

// Claude Code gives the servers it starts the id of their session.
function readSessionId(value: string | undefined): string | null {
  return value === undefined || value === '' ? null : value;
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
    pageAddresses: openPageAddresses(configFolder),
    startedForReview: findStartedForReview(args.forReviewId),
  });

  closeOnExit(app);
  console.log(`Projects folder: ${rootFolder.path}`);
  await presentPage({
    url: app.url,
    opensBrowser: args.opensBrowser,
    browserCommands: listBrowserCommands(process.env.BROWSER, process.platform),
    print: (line) => {
      console.log(line);
    },
  });
}

function findStartedForReview(reviewId: string | null): StartedForReview | null {
  if (reviewId === null) return null;

  return { reviewId, limits: REVIEWS_END_LIMITS };
}

// Claude Code's Stop hook runs this after every turn. CLAUDE_PID is set only for hooks.
async function runWait(
  args: WaitArguments,
  configFolder: string,
  databasePath: string,
): Promise<void> {
  const hookText = await readStream(process.stdin);
  const { sessionId } = readHookInput(
    hookText,
    'pairview wait needs the Stop hook input on stdin.',
  );
  const agentPid = readAgentPid(process.env.CLAUDE_PID);
  const outcome = await runWaiter({
    databasePath,
    waitersFolder: join(configFolder, 'waiters'),
    listener: { sessionId, agentPid },
    limits: { idleMs: args.idleMinutes * MS_PER_MINUTE, pollMs: POLL_MS },
  });
  const { exitCode, message } = describeOutcome(outcome, args.idleMinutes);

  if (message !== '') process.stderr.write(message);

  process.exitCode = exitCode;
}

// Claude Code's SessionStart hook runs this. It prints nothing, since Claude would read that output
// as part of the session.
async function runSessionStart(configFolder: string): Promise<void> {
  const hookText = await readStream(process.stdin);
  const hook = { hookText, agentPidText: process.env.CLAUDE_PID };

  recordSessionStart(hook, openAgentSessions(configFolder));
}

function openAgentSessions(configFolder: string): AgentSessions {
  return new AgentSessions(join(configFolder, AGENT_SESSIONS_FOLDER), isProcessRunning);
}

function openPageAddresses(configFolder: string): PageAddresses {
  const folder = join(configFolder, PAGES_FOLDER);

  return new PageAddresses({ folder, ownPid: process.pid, isRunning: isProcessRunning });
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
