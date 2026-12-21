import { spawn } from 'node:child_process';

export interface BrowserCommand {
  readonly command: string;
  readonly args: readonly string[];
}

export interface BrowserLimits {
  // A command still running after this long is taken as the browser itself, which has opened.
  readonly settleMs: number;
}

const DEFAULT_LIMITS: BrowserLimits = Object.freeze({ settleMs: 3000 });

const MAC_COMMANDS: readonly BrowserCommand[] = Object.freeze([{ command: 'open', args: [] }]);

// Not cmd's start: cmd would read the & in the link as the start of another command.
const WINDOWS_COMMANDS: readonly BrowserCommand[] = Object.freeze([
  { command: 'rundll32', args: ['url.dll,FileProtocolHandler'] },
]);

// wslview opens the Windows browser from WSL.
const LINUX_COMMANDS: readonly BrowserCommand[] = Object.freeze([
  { command: 'wslview', args: [] },
  { command: 'xdg-open', args: [] },
]);

const SYSTEM_COMMANDS: Readonly<Partial<Record<NodeJS.Platform, readonly BrowserCommand[]>>> =
  Object.freeze({ darwin: MAC_COMMANDS, win32: WINDOWS_COMMANDS });

// $BROWSER first, as the user chose it.
export function listBrowserCommands(
  browser: string | undefined,
  platform: NodeJS.Platform,
): readonly BrowserCommand[] {
  const systemCommands = SYSTEM_COMMANDS[platform] ?? LINUX_COMMANDS;

  if (browser === undefined || browser === '') return systemCommands;

  return [{ command: browser, args: [] }, ...systemCommands];
}

// Tries each command in turn; false when none of them opened the link.
export async function openInBrowser(
  url: string,
  commands: readonly BrowserCommand[],
  limits: BrowserLimits = DEFAULT_LIMITS,
): Promise<boolean> {
  for (const browserCommand of commands) {
    // Windows refuses a blocked program with an exception, not with an error event.
    const opened = await runBrowserCommand(browserCommand, url, limits).catch(() => false);

    if (opened) return true;
  }

  return false;
}

// No shell, so the link reaches the command as one argument, whatever it holds.
function runBrowserCommand(
  { command, args }: BrowserCommand,
  url: string,
  { settleMs }: BrowserLimits,
): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(command, [...args, url], { detached: true, stdio: 'ignore' });
    const settled = setTimeout(() => {
      child.unref();
      resolve(true);
    }, settleMs);

    child.once('error', () => {
      clearTimeout(settled);
      resolve(false);
    });
    child.once('exit', (code) => {
      clearTimeout(settled);
      resolve(code === 0);
    });
  });
}
