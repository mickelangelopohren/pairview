import type {
  ChangedFilesResponse,
  LoadedReviewResponse,
  ProjectsResponse,
  ReviewResponse,
} from '@pairview/shared';
import { expect, onTestFinished } from 'vitest';
import { AddressFile } from '../../../src/page/address-file.js';
import { RootFolder } from '../../../src/root-folder.js';
import { SettingsFile } from '../../../src/settings-file.js';
import { startApp, type AppOptions, type RunningApp } from '../../../src/start-app.js';
import { UserSettings } from '../../../src/user-settings.js';
import { createTempFolder, TestProject } from './test-project.js';

const ANY_FREE_PORT = 0;
const NO_WEB_FOLDER = '/missing';

export interface TestAppOptions {
  readonly webFolder?: string;
  readonly untilReviewsEnd?: AppOptions['untilReviewsEnd'];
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
    readonly addressPath: string,
    private readonly app: RunningApp,
  ) {}

  static async start(options: TestAppOptions = {}): Promise<TestApp> {
    const { webFolder = NO_WEB_FOLDER, untilReviewsEnd = null } = options;
    const rootDir = createTempFolder();
    const configFolder = createTempFolder();
    const project = new TestProject(rootDir, 'shop');
    const databasePath = `${configFolder}/pairview.db`;
    const settingsFile = new SettingsFile(`${configFolder}/settings.json`);
    const addressPath = `${configFolder}/address.json`;
    const app = await startApp({
      rootFolder: RootFolder.open(rootDir, settingsFile),
      userSettings: new UserSettings(settingsFile),
      databasePath,
      port: ANY_FREE_PORT,
      webFolder,
      addressFile: new AddressFile(addressPath, process.pid),
      untilReviewsEnd,
    });

    onTestFinished(() => app.close());

    const { origin, hash } = new URL(app.url);
    const token = hash.replace('#token=', '');

    return new TestApp(origin, token, project, databasePath, addressPath, app);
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
