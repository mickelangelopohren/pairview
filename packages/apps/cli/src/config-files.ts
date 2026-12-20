import { join } from 'node:path';
import { AgentSessions } from './hooks/agent-sessions.js';
import { PageAddresses } from './page/page-addresses.js';
import { isProcessRunning } from './process-running.js';
import { SettingsFile } from './settings-file.js';

const PAGES_FOLDER = 'pages';
const AGENT_SESSIONS_FOLDER = 'agent-sessions';
const SETTINGS_FILE = 'settings.json';

export function openAgentSessions(configFolder: string): AgentSessions {
  return new AgentSessions(join(configFolder, AGENT_SESSIONS_FOLDER), isProcessRunning);
}

export function openPageAddresses(configFolder: string): PageAddresses {
  const folder = join(configFolder, PAGES_FOLDER);

  return new PageAddresses({ folder, ownPid: process.pid, isRunning: isProcessRunning });
}

export function openSettingsFile(configFolder: string): SettingsFile {
  return new SettingsFile(join(configFolder, SETTINGS_FILE));
}
