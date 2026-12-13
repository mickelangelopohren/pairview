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

// $BROWSER first, as the user chose it. wslview opens the Windows browser from WSL.
export function listBrowserCommands(
  browser: string | undefined,
  platform: NodeJS.Platform,
): readonly BrowserCommand[] {
  const chosen = browser === undefined || browser === '' ? [] : [{ command: browser, args: [] }];
  const system =
    platform === 'darwin'
      ? [{ command: 'open', args: [] }]
      : [
          { command: 'wslview', args: [] },
          { command: 'xdg-open', args: [] },
        ];

  return [...chosen, ...system];
}

// Tries each command in turn; false when none of them opened the link.
export async function openInBrowser(
  url: string,
  commands: readonly BrowserCommand[],
  limits: BrowserLimits = DEFAULT_LIMITS,
): Promise<boolean> {
  for (const browserCommand of commands) {
    const opened = await runBrowserCommand(browserCommand, url, limits);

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
