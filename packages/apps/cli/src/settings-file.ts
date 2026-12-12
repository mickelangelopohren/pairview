import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const OWNER_ONLY_FOLDER = 0o700;

export type SettingValues = Readonly<Record<string, unknown>>;

// Several settings share one file, so saving one keeps the others.
export class SettingsFile {
  constructor(private readonly path: string) {}

  read(): SettingValues {
    if (!existsSync(this.path)) return {};

    const text = readFileSync(this.path, 'utf8');
    const settings = parseJson(text);

    // A damaged file is read as empty: it only holds preferences, which fall back to defaults.
    return isSettingValues(settings) ? settings : {};
  }

  save(changes: SettingValues): void {
    const settings = { ...this.read(), ...changes };
    const text = JSON.stringify(settings, null, 2);

    mkdirSync(dirname(this.path), { recursive: true, mode: OWNER_ONLY_FOLDER });
    writeFileSync(this.path, `${text}\n`);
  }
}

function isSettingValues(value: unknown): value is SettingValues {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) return null;

    throw error;
  }
}
