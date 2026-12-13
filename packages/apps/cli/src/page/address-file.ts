import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const OWNER_ONLY_FOLDER = 0o700;
const OWNER_ONLY_FILE = 0o600;
const LOCAL_HOST = '127.0.0.1';

export interface PageAddress {
  readonly origin: string;
  readonly token: string;
}

interface AddressFileContent extends PageAddress {
  readonly pid: number;
}

// Tells other Pairview processes, such as the MCP server, where the running page is. The file holds
// the token, so only the user may read it.
export class AddressFile {
  constructor(
    private readonly path: string,
    private readonly ownPid: number,
  ) {}

  write(address: PageAddress): void {
    const content: AddressFileContent = { ...address, pid: this.ownPid };
    const text = JSON.stringify(content, null, 2);
    const partialPath = `${this.path}.${String(this.ownPid)}.partial`;

    mkdirSync(dirname(this.path), { recursive: true, mode: OWNER_ONLY_FOLDER });
    writeFileSync(partialPath, `${text}\n`, { mode: OWNER_ONLY_FILE });

    // A reader sees the old file or the whole new one, never half of it.
    renameSync(partialPath, this.path);
  }

  // Null when no page wrote one, or when the file is not one Pairview wrote: the token must never
  // be sent anywhere but this machine.
  read(): PageAddress | null {
    const content = this.readContent();

    if (content === null) return null;

    const { origin, token } = content;

    if (typeof origin !== 'string' || typeof token !== 'string') return null;
    if (!isLocalOrigin(origin)) return null;

    return { origin, token };
  }

  // A page started later may have replaced the file; that page removes it when it stops.
  remove(): void {
    if (this.readWriterPid() === this.ownPid) rmSync(this.path, { force: true });
  }

  private readWriterPid(): number | null {
    const content = this.readContent();

    return typeof content?.pid === 'number' ? content.pid : null;
  }

  private readContent(): Partial<Record<keyof AddressFileContent, unknown>> | null {
    try {
      const content: unknown = JSON.parse(readFileSync(this.path, 'utf8'));

      return typeof content === 'object' && content !== null ? content : null;
    } catch {
      return null;
    }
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
