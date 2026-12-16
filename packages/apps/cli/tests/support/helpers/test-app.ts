import { createOpenReview } from '@pairview/core';
import { GitCli } from '@pairview/git-cli';
import type {
  ChangedFilesResponse,
  LoadedReviewResponse,
  ProjectsResponse,
  ReviewResponse,
} from '@pairview/shared';
import { SqliteStorage } from '@pairview/storage-sqlite';
import { randomUUID } from 'node:crypto';
import { expect, onTestFinished } from 'vitest';
import { RootFolder } from '../../../src/root-folder.js';
import { SettingsFile } from '../../../src/settings-file.js';
import { startApp, type AppOptions, type RunningApp } from '../../../src/start-app.js';
import { UserSettings } from '../../../src/user-settings.js';
import { openPageAddresses } from './open-page-addresses.js';
import { createTempFolder, TestProject } from './test-project.js';

const ANY_FREE_PORT = 0;
const NO_WEB_FOLDER = '/missing';

export interface TestAppOptions {
  readonly webFolder?: string;
  readonly startedForReview?: AppOptions['startedForReview'];
  // Shares another app's database, as the page and the MCP server do.
  readonly databasePath?: string;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiResponse {
  readonly status: number;
  readonly body: unknown;
}

export class TestApp {
  private constructor(
    readonly origin: string,
    readonly token: string,
    readonly project: TestProject,
    readonly databasePath: string,
    readonly pagesFolder: string,
    private readonly app: RunningApp,
  ) {}

  static async start(options: TestAppOptions = {}): Promise<TestApp> {
    const configFolder = createTempFolder();
    const {
      webFolder = NO_WEB_FOLDER,
      startedForReview = null,
      databasePath = `${configFolder}/pairview.db`,
    } = options;
    const rootDir = createTempFolder();
    const project = new TestProject(rootDir, 'shop');
    const settingsFile = new SettingsFile(`${configFolder}/settings.json`);
    const pagesFolder = `${configFolder}/pages`;
    const app = await startApp({
      rootFolder: RootFolder.open(rootDir, settingsFile),
      userSettings: new UserSettings(settingsFile),
      databasePath,
      port: ANY_FREE_PORT,
      webFolder,
      pageAddresses: openPageAddresses(pagesFolder, { ownPid: process.pid }),
      startedForReview,
    });

    onTestFinished(() => app.close());

    const { origin, hash } = new URL(app.url);
    const token = hash.replace('#token=', '');

    return new TestApp(origin, token, project, databasePath, pagesFolder, app);
  }

  stop(): Promise<void> {
    return this.app.close();
  }

  async call(method: Method, path: string, body?: unknown): Promise<ApiResponse> {
    const headers = new Headers({ authorization: `Bearer ${this.token}` });

    if (body !== undefined) headers.set('content-type', 'application/json');

    const text = body === undefined ? null : JSON.stringify(body);
    const response = await fetch(`${this.origin}/api${path}`, { method, headers, body: text });

    return { status: response.status, body: await response.json() };
  }

  async callOk<Body>(method: Method, path: string, body?: unknown): Promise<Body> {
    const response = await this.call(method, path, body);

    expect(response).toMatchObject({ status: 200 });

    return response.body as Body;
  }

  async findRepoId(): Promise<string> {
    const [project] = await this.callOk<ProjectsResponse>('GET', '/projects');

    return project?.repoId ?? '';
  }

  async openReview(): Promise<LoadedReviewResponse> {
    const repoId = await this.findRepoId();

    return this.callOk('POST', '/reviews', { repoId, baseRef: 'main', headRef: 'feature' });
  }

  // What an agent's start_review does: the review is stored without the web app, here for a
  // project outside the projects folder.
  async storeReviewAsAgent(): Promise<string> {
    const project = new TestProject(createTempFolder(), 'blog');
    const storage = new SqliteStorage(this.databasePath);
    const openReview = createOpenReview({
      git: new GitCli(),
      reviews: storage.reviews,
      snapshots: storage.snapshots,
      clock: { now: () => new Date() },
      ids: { generate: () => randomUUID() },
    });
    const target = { repoPath: project.path, baseRef: 'main', headRef: 'feature' };
    const opened = await openReview(target);
    storage.close();

    if (!opened.ok) throw new Error(opened.error);

    return opened.value.review.id;
  }

  async comment({ review }: LoadedReviewResponse, body: string): Promise<ReviewResponse> {
    const comment = { path: 'cart.ts', side: 'new', line: 2, codeLines: ['2'], body };
    const roundId = review.openRound.id;

    return this.callOk('POST', `/reviews/${review.id}/comments`, { ...comment, roundId });
  }

  async send({ review, snapshot }: LoadedReviewResponse): Promise<ReviewResponse> {
    const round = { roundId: review.openRound.id, snapshotId: snapshot.id };

    return this.callOk('POST', `/reviews/${review.id}/send`, round);
  }

  async listFiles({ review, snapshot }: LoadedReviewResponse): Promise<ChangedFilesResponse> {
    return this.callOk('GET', `/reviews/${review.id}/files?snapshotId=${snapshot.id}&mode=round`);
  }
}
