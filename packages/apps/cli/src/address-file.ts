import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const OWNER_ONLY_FOLDER = 0o700;
const OWNER_ONLY_FILE = 0o600;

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

  // A page started later may have replaced the file; that page removes it when it stops.
  remove(): void {
    if (this.readWriterPid() === this.ownPid) rmSync(this.path, { force: true });
  }

  private readWriterPid(): number | null {
    try {
      const content = JSON.parse(readFileSync(this.path, 'utf8')) as Partial<AddressFileContent>;

      return content.pid ?? null;
    } catch {
      return null;
    }
  }
}
