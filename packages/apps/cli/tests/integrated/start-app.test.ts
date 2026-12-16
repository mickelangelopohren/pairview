import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { RootFolder } from '../../src/root-folder.js';
import { SettingsFile } from '../../src/settings-file.js';
import { startApp, type AppOptions } from '../../src/start-app.js';
import { UserSettings } from '../../src/user-settings.js';
import { openPageAddresses } from '../support/helpers/open-page-addresses.js';
import { TestApp } from '../support/helpers/test-app.js';
import { createTempFolder } from '../support/helpers/test-project.js';

const ANY_FREE_PORT = 0;
const QUICK_REVIEWS_END = Object.freeze({ checkMs: 10, graceMs: 30 });
const WAIT_STEP_MS = 10;
const WAIT_STEPS = 200;

async function waitUntilRemoved(path: string): Promise<void> {
  for (let step = 0; step < WAIT_STEPS && existsSync(path); step += 1) {
    await sleep(WAIT_STEP_MS);
  }
}

function createAppOptions(
  port: number,
  startedForReview: AppOptions['startedForReview'] = null,
): AppOptions {
  const rootDir = createTempFolder();
  const settingsFile = new SettingsFile(join(rootDir, 'settings.json'));

  return {
    rootFolder: RootFolder.open(rootDir, settingsFile),
    userSettings: new UserSettings(settingsFile),
    databasePath: join(rootDir, 'pairview.db'),
    port,
    webFolder: '/missing',
    pageAddresses: openPageAddresses(join(rootDir, 'pages'), { ownPid: process.pid }),
    startedForReview,
  };
}

function findAddressFile(pagesFolder: string): string {
  return join(pagesFolder, `${String(process.pid)}.json`);
}

describe('startApp', () => {
  it('listens only on this machine', async () => {
    const app = await TestApp.start();

    expect(new URL(app.origin).hostname).toBe('127.0.0.1');
  });

  it('explains that the port is in use', async () => {
    const running = await TestApp.start();
    const port = Number(new URL(running.origin).port);

    const starting = startApp(createAppOptions(port));

    await expect(starting).rejects.toThrow(`Port ${String(port)} is in use`);
  });

  it('writes the address other Pairview processes find it by', async () => {
    const app = await TestApp.start();

    const saved: unknown = JSON.parse(readFileSync(findAddressFile(app.pagesFolder), 'utf8'));

    expect(saved).toEqual({ origin: app.origin, token: app.token });
  });

  it('removes its address when it stops', async () => {
    const options = createAppOptions(ANY_FREE_PORT);
    const app = await startApp(options);
    const addressPath = findAddressFile(join(options.rootFolder.path, 'pages'));

    await app.close();

    expect(existsSync(addressPath)).toBe(false);
  });

  it('stops by itself once the review it was started for is not active', async () => {
    const startedForReview = { reviewId: 'missing', limits: QUICK_REVIEWS_END };
    const options = createAppOptions(ANY_FREE_PORT, startedForReview);
    const app = await startApp(options);
    const addressPath = findAddressFile(join(options.rootFolder.path, 'pages'));

    await waitUntilRemoved(addressPath);

    expect(existsSync(addressPath)).toBe(false);
    await expect(fetch(new URL(app.url).origin)).rejects.toThrow();
  });

  it('keeps running while the review it was started for is active', async () => {
    const agentSide = await TestApp.start();
    const reviewId = await agentSide.storeReviewAsAgent();
    const startedForReview = { reviewId, limits: QUICK_REVIEWS_END };
    const { databasePath } = agentSide;

    const app = await TestApp.start({ startedForReview, databasePath });
    await sleep(QUICK_REVIEWS_END.graceMs * 3);

    expect(existsSync(findAddressFile(app.pagesFolder))).toBe(true);
  });

  it('keeps running with no active review, when the user started it', async () => {
    const app = await TestApp.start();

    await sleep(QUICK_REVIEWS_END.graceMs * 3);

    expect(existsSync(findAddressFile(app.pagesFolder))).toBe(true);
  });
});
