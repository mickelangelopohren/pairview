import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseArguments } from '../../../src/parse-arguments.js';
import { END_REVIEW_COMMAND, START_REVIEW_COMMAND } from '../../../src/plugin-commands.js';

const REPO_ROOT = join(import.meta.dirname, '../../../../../..');
const PLUGIN_FOLDER = join(REPO_ROOT, 'plugins/claude-code');
const PLUGIN_ROOT_VARIABLE = '${CLAUDE_PLUGIN_ROOT}';

interface PluginManifest {
  readonly name: string;
  readonly version: string;
}

interface PluginPackage {
  readonly dependencies: Readonly<Record<string, string>>;
}

interface PluginLockfile {
  readonly packages: Readonly<Record<string, { readonly version?: string }>>;
}

interface McpConfig {
  readonly mcpServers: Readonly<
    Record<string, { readonly command: string; readonly args: string[] }>
  >;
}

interface Hook {
  readonly command: string;
  readonly args?: readonly string[];
  readonly asyncRewake?: boolean;
}

interface HookGroup {
  readonly matcher?: string;
  readonly hooks: readonly Hook[];
}

interface HooksConfig {
  readonly hooks: Readonly<Record<'SessionStart' | 'PreToolUse' | 'Stop', readonly HookGroup[]>>;
}

interface Marketplace {
  readonly plugins: readonly { readonly name: string; readonly source: string }[];
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function readManifest(): PluginManifest {
  return readJson(join(PLUGIN_FOLDER, '.claude-plugin/plugin.json')) as PluginManifest;
}

function readPluginName(): string {
  return readManifest().name;
}

function readServers(): McpConfig['mcpServers'] {
  return (readJson(join(PLUGIN_FOLDER, '.mcp.json')) as McpConfig).mcpServers;
}

function readHookGroups(event: keyof HooksConfig['hooks']): readonly HookGroup[] {
  const { hooks } = readJson(join(PLUGIN_FOLDER, 'hooks/hooks.json')) as HooksConfig;

  return hooks[event];
}

function readHooks(event: keyof HooksConfig['hooks']): HookGroup['hooks'] {
  return readHookGroups(event).flatMap((group) => group.hooks);
}

// A plugin command /<plugin>:<name> comes from the file commands/<name>.md.
function findCommandFile(command: string): string {
  const [pluginName = '', fileName = ''] = command.replace('/', '').split(':');

  expect(pluginName).toBe(readPluginName());

  return join(PLUGIN_FOLDER, 'commands', `${fileName}.md`);
}

function readAllowedTools(commandFile: string): string {
  const match = /^allowed-tools: (.+)$/m.exec(readFileSync(commandFile, 'utf8'));

  return match?.[1] ?? '';
}

// Claude Code names a plugin's MCP tools mcp__plugin_<plugin>_<server>__<tool>.
function toolName(tool: string): string {
  const [serverName = ''] = Object.keys(readServers());

  return `mcp__plugin_${readPluginName()}_${serverName}__${tool}`;
}

// Claude Code uses a shell for a hook without args, and the shell may be blocked (ADR-008).
function parseCliCall({ command, args = [] }: Hook): ReturnType<typeof parseArguments> {
  const [launcher = '', ...pairviewArgs] = args;

  expect(command).toBe('node');
  expect(launcher.startsWith(PLUGIN_ROOT_VARIABLE)).toBe(true);
  expect(existsSync(launcher.replace(PLUGIN_ROOT_VARIABLE, PLUGIN_FOLDER))).toBe(true);

  return parseArguments(pairviewArgs);
}

describe('the Claude Code plugin', () => {
  // Claude Code installs what the lockfile names, and only when the plugin's version changes.
  it('installs the Pairview of its own version, and nothing else', () => {
    const { version } = readManifest();
    const { dependencies } = readJson(join(PLUGIN_FOLDER, 'package.json')) as PluginPackage;
    const { packages } = readJson(join(PLUGIN_FOLDER, 'package-lock.json')) as PluginLockfile;

    expect(dependencies).toEqual({ pairview: version });
    expect(Object.keys(packages)).toEqual(['', 'node_modules/pairview']);
    expect(packages['node_modules/pairview']?.version).toBe(version);
  });

  it('runs the Pairview MCP server without a shell', () => {
    const calls = Object.values(readServers()).map(parseCliCall);

    expect(calls).toEqual([{ command: 'mcp' }]);
  });

  it('waits for sent reviews after each turn, waking Claude when one arrives', () => {
    const stopHooks = readHooks('Stop');

    expect(stopHooks.map(parseCliCall)).toEqual([expect.objectContaining({ command: 'wait' })]);
    expect(stopHooks[0]?.asyncRewake).toBe(true);
  });

  // Without a matcher it runs on startup, resume and /clear, so every session id of a Claude
  // process is recorded.
  it('records which Claude process runs each session, whenever a session starts', () => {
    const groups = readHookGroups('SessionStart');
    const calls = readHooks('SessionStart').map(parseCliCall);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.matcher).toBeUndefined();
    expect(calls).toEqual([{ command: 'session-start' }]);
  });

  it('records the Claude process again right before start_review, which checks it', () => {
    const groups = readHookGroups('PreToolUse');
    const calls = readHooks('PreToolUse').map(parseCliCall);

    expect(groups.map(({ matcher }) => matcher)).toEqual([toolName('start_review')]);
    expect(calls).toEqual([{ command: 'session-start' }]);
  });

  it('has the commands the texts tell the user to run', () => {
    expect(existsSync(findCommandFile(START_REVIEW_COMMAND))).toBe(true);
    expect(existsSync(findCommandFile(END_REVIEW_COMMAND))).toBe(true);
  });

  it('lets each command call its tool without asking', () => {
    expect(readAllowedTools(findCommandFile(START_REVIEW_COMMAND))).toBe(toolName('start_review'));
    expect(readAllowedTools(findCommandFile(END_REVIEW_COMMAND))).toBe(toolName('end_review'));
  });

  // Claude Code may not have given Claude the tool's definition yet when the command runs.
  it('names the argument start_review needs', () => {
    const command = readFileSync(findCommandFile(START_REVIEW_COMMAND), 'utf8');

    expect(command).toContain('`folder`');
  });

  it('is listed in the marketplace of this repo', () => {
    const marketplacePath = join(REPO_ROOT, '.claude-plugin/marketplace.json');
    const marketplace = readJson(marketplacePath) as Marketplace;

    expect(marketplace.plugins).toEqual([
      expect.objectContaining({ name: readPluginName(), source: './plugins/claude-code' }),
    ]);
  });
});
