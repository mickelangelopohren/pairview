import { openInBrowser, type BrowserCommand } from './open-in-browser.js';

export interface PagePresentation {
  readonly url: string;
  readonly opensBrowser: boolean;
  readonly browserCommands: readonly BrowserCommand[];
  readonly print: (line: string) => void;
}

// The link is always printed, and first: a browser can take seconds to open, or be the wrong one.
export async function presentPage(presentation: PagePresentation): Promise<void> {
  const { url, opensBrowser, browserCommands, print } = presentation;

  print(`Pairview is running at ${url}`);

  if (!opensBrowser) return;

  const opened = await openInBrowser(url, browserCommands);

  if (!opened) print('No browser could be opened. Open the link above yourself.');
}
