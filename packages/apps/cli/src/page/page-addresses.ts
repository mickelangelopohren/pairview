import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

const OWNER_ONLY_FOLDER = 0o700;
const OWNER_ONLY_FILE = 0o600;
const LOCAL_HOST = '127.0.0.1';
const FILE_NAME = /^(\d+)\.json$/;

export interface PageAddress {
  readonly origin: string;
  readonly token: string;
}

export interface PageAddressesOptions {
  readonly folder: string;
  readonly ownPid: number;
  readonly isRunning: (pid: number) => boolean;
}

// Tells other Pairview processes, such as the MCP server, where the running pages are. Each page
// has its own file, named by its pid, so one that stops never hides another. The files hold the
// tokens, so only the user may read them.
export class PageAddresses {
  constructor(private readonly options: PageAddressesOptions) {}

  write({ origin, token }: PageAddress): void {
    const { folder, ownPid } = this.options;
    const path = this.findPath(ownPid);
    const partialPath = `${path}.partial`;
    const text = JSON.stringify({ origin, token }, null, 2);

    mkdirSync(folder, { recursive: true, mode: OWNER_ONLY_FOLDER });
    this.removeLeftBehind();
    writeFileSync(partialPath, `${text}\n`, { mode: OWNER_ONLY_FILE });

    // A reader sees no file or the whole one, never half of it.
    renameSync(partialPath, path);
  }

  remove(): void {
    const path = this.findPath(this.options.ownPid);
    rmSync(path, { force: true });
  }

  // The page started last comes first.
  list(): readonly PageAddress[] {
    const paths = this.listPids().map((pid) => this.findPath(pid));
    const newestFirst = [...paths].sort((a, b) => readWrittenAt(b) - readWrittenAt(a));
    const addresses = newestFirst.map(readAddress);

    return addresses.filter((address) => address !== null);
  }

  // A page killed without stopping could not remove its own file.
  private removeLeftBehind(): void {
    const { isRunning } = this.options;
    const stoppedPids = this.listPids().filter((pid) => !isRunning(pid));

    for (const pid of stoppedPids) {
      rmSync(this.findPath(pid), { force: true });
    }
  }

  private findPath(pid: number): string {
    return join(this.options.folder, `${String(pid)}.json`);
  }

  private listPids(): readonly number[] {
    const matches = this.listFileNames().map((name) => FILE_NAME.exec(name));

    return matches.flatMap((match) => (match === null ? [] : [Number(match[1])]));
  }

  private listFileNames(): readonly string[] {
    try {
      return readdirSync(this.options.folder);
    } catch {
      return [];
    }
  }
}

// A page may stop, and remove its file, while the files are being read.
function readWrittenAt(path: string): number {
  return statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0;
}

// Null when the file is not one Pairview wrote: the token must never be sent anywhere but this
// machine.
function readAddress(path: string): PageAddress | null {
  const content = readContent(path);

  if (content === null) return null;

  const { origin, token } = content;

  if (typeof origin !== 'string' || typeof token !== 'string') return null;

  if (!isLocalOrigin(origin)) return null;

  return { origin, token };
}

function readContent(path: string): Partial<Record<keyof PageAddress, unknown>> | null {
  try {
    const content: unknown = JSON.parse(readFileSync(path, 'utf8'));

    return typeof content === 'object' && content !== null ? content : null;
  } catch {
    return null;
  }
}

function isLocalOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);

    return url.protocol === 'http:' && url.hostname === LOCAL_HOST;
  } catch {
    return false;
  }
}
