import type { HasActiveReview } from '@pairview/core';
import { GitCli } from '@pairview/git-cli';
import { JsLineDiff } from '@pairview/line-diff';
import { SqliteStorage } from '@pairview/storage-sqlite';
import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import type { AddressFile } from './page/address-file.js';
import {
  watchReviewsEnd,
  type ReviewsEndLimits,
  type ReviewsEndWatch,
} from './page/watch-reviews-end.js';
import { createServer } from './server/create-server.js';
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
  readonly addressFile: AddressFile;
  // Null for a page the user started, which runs until they stop it.
  readonly untilReviewsEnd: ReviewsEndLimits | null;
}

export interface RunningApp {
  readonly url: string;
  close(): Promise<void>;
}

export async function startApp(options: AppOptions): Promise<RunningApp> {
  const { rootFolder, userSettings, databasePath, port, webFolder, addressFile, untilReviewsEnd } =
    options;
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
  const closesWhenReviewsEnd = untilReviewsEnd !== null;
  const server = createServer({
    rootFolder,
    userSettings,
    token,
    useCases,
    webAssets,
    closesWhenReviewsEnd,
  });

  // Started before listening: hooks cannot be added after it, and onClose must stop the watch.
  const reviewsEndWatch = startReviewsEndWatch(server, useCases.hasActiveReview, untilReviewsEnd);

  server.addHook('onClose', (_server, done) => {
    reviewsEndWatch?.stop();
    addressFile.remove();
    storage.close();
    done();
  });

  const address = await listen(server, port);

  addressFile.write({ origin: address, token });

  // Browsers never send what comes after the #, so the token stays out of requests and logs.
  const url = `${address}/#token=${token}`;

  return { url, close: () => server.close() };
}

function startReviewsEndWatch(
  server: FastifyInstance,
  hasActiveReview: HasActiveReview,
  untilReviewsEnd: ReviewsEndLimits | null,
): ReviewsEndWatch | null {
  if (untilReviewsEnd === null) return null;

  const stopPage = (): void => {
    void server.close();
  };

  return watchReviewsEnd(hasActiveReview, untilReviewsEnd, stopPage);
}

async function listen(server: FastifyInstance, port: number): Promise<string> {
  try {
    return await server.listen({ host: LOCAL_HOST, port });
  } catch (error) {
    await server.close();

    throw describeListenError(error, port);
  }
}

function describeListenError(error: unknown, port: number): unknown {
  const isPortTaken = error instanceof Error && 'code' in error && error.code === 'EADDRINUSE';

  if (!isPortTaken) return error;

  return new UserError(`Port ${String(port)} is in use. Choose another: pairview --port <number>`);
}
