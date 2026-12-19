import { GitCli } from '@pairview/git-cli';
import { JsLineDiff } from '@pairview/line-diff';
import { SqliteStorage } from '@pairview/storage-sqlite';
import { randomUUID } from 'node:crypto';
import { OpenedReviews, type HasOpenedReviewActive } from './page/opened-reviews.js';
import type { PageAddresses } from './page/page-addresses.js';
import {
  watchReviewsEnd,
  type ReviewsEndLimits,
  type ReviewsEndWatch,
} from './page/watch-reviews-end.js';
import { createServer, type PairviewServer } from './server/create-server.js';
import { createSessionToken } from './server/session-token.js';
import { createUseCases } from './use-cases.js';
import { readWebAssets } from './web-assets.js';
import type { RootFolder } from './root-folder.js';
import { UserError } from './user-error.js';
import type { UserSettings } from './user-settings.js';

const LOCAL_HOST = '127.0.0.1';

export interface AppOptions {
  readonly rootFolder: RootFolder;
  readonly userSettings: UserSettings;
  readonly databasePath: string;
  readonly port: number;
  readonly webFolder: string;
  readonly pageAddresses: PageAddresses;
  // Null for a page the user started, which runs until they stop it.
  readonly startedForReview: StartedForReview | null;
}

// A page start_review started stops once the reviews it has shown have all ended.
export interface StartedForReview {
  readonly reviewId: string;
  readonly limits: ReviewsEndLimits;
}

export interface RunningApp {
  readonly url: string;
  close(): Promise<void>;
}

export async function startApp(options: AppOptions): Promise<RunningApp> {
  const {
    rootFolder,
    userSettings,
    databasePath,
    port,
    webFolder,
    pageAddresses,
    startedForReview,
  } = options;
  const storage = new SqliteStorage(databasePath);
  const useCases = createUseCases({
    git: new GitCli(),
    reviews: storage.reviews,
    snapshots: storage.snapshots,
    listenings: storage.listenings,
    lineDiff: new JsLineDiff(),
    clock: { now: () => new Date() },
    ids: { generate: () => randomUUID() },
  });
  const token = createSessionToken();
  const webAssets = readWebAssets(webFolder);
  const openedReviews = new OpenedReviews();
  const hasOpenedReviewActive = (): Promise<boolean> =>
    useCases.hasActiveReview(openedReviews.list());

  // Counted as shown from the start: the browser may take a while to open it.
  if (startedForReview !== null) openedReviews.add(startedForReview.reviewId);

  const server = createServer({
    rootFolder,
    userSettings,
    token,
    useCases,
    webAssets,
    closesWhenReviewsEnd: startedForReview !== null,
    openedReviews,
    hasOpenedReviewActive,
  });

  let stopped: Promise<void> | null = null;
  // The page stops when the user stops it, or by itself once its reviews have ended.
  const stop = (): Promise<void> => {
    stopped ??= stopServer(server, () => {
      reviewsEndWatch?.stop();
      pageAddresses.remove();
      storage.close();
    });

    return stopped;
  };
  const reviewsEndWatch = startReviewsEndWatch(stop, hasOpenedReviewActive, startedForReview);
  const address = await listen(server, port, stop);

  pageAddresses.write({ origin: address, token });

  // Browsers never send what comes after the #, so the token stays out of requests and logs.
  const url = `${address}/#token=${token}`;

  return { url, close: stop };
}

async function stopServer(server: PairviewServer, cleanUp: () => void): Promise<void> {
  await server.close();
  cleanUp();
}

function startReviewsEndWatch(
  stop: () => Promise<void>,
  hasOpenedReviewActive: HasOpenedReviewActive,
  startedForReview: StartedForReview | null,
): ReviewsEndWatch | null {
  if (startedForReview === null) return null;

  const stopPage = (): void => {
    void stop();
  };

  return watchReviewsEnd(hasOpenedReviewActive, startedForReview.limits, stopPage);
}

async function listen(
  server: PairviewServer,
  port: number,
  stop: () => Promise<void>,
): Promise<string> {
  try {
    return await server.listen(LOCAL_HOST, port);
  } catch (error) {
    await stop();

    throw describeListenError(error, port);
  }
}

function describeListenError(error: unknown, port: number): unknown {
  const isPortTaken = error instanceof Error && 'code' in error && error.code === 'EADDRINUSE';

  if (!isPortTaken) return error;

  return new UserError(`Port ${String(port)} is in use. Choose another: pairview --port <number>`);
}
