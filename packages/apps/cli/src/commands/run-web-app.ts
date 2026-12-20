import { join } from 'node:path';
import { openPageAddresses, openSettingsFile } from '../config-files.js';
import { listBrowserCommands } from '../page/open-in-browser.js';
import { presentPage } from '../page/present-page.js';
import type { WebArguments } from '../parse-arguments.js';
import { RootFolder } from '../root-folder.js';
import { startApp, type RunningApp, type StartedForReview } from '../start-app.js';
import { UserSettings } from '../user-settings.js';

// Long enough for the page to say it is closing.
const REVIEWS_END_LIMITS = Object.freeze({ checkMs: 1000, graceMs: 5000 });

export async function runWebApp(
  args: WebArguments,
  configFolder: string,
  databasePath: string,
): Promise<void> {
  const settingsFile = openSettingsFile(configFolder);
  const rootFolder = RootFolder.open(args.rootDir, settingsFile);
  const userSettings = new UserSettings(settingsFile);
  const app = await startApp({
    rootFolder,
    userSettings,
    databasePath,
    port: args.port,
    // The build puts every script in dist, next to the page's folder.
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

function closeOnExit(app: RunningApp): void {
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => void app.close());
  }
}
