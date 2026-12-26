import { useState } from 'react';
import { readSaved, save } from '../common/storage.js';
import type { CodeMode } from '../file/file-source.js';

export type Theme = 'dark' | 'dimmed' | 'light';

export interface Settings {
  readonly theme: Theme;
  readonly codeTheme: Theme | 'match';
  readonly allFilesMode: CodeMode;
  readonly compactDiff: boolean;
  readonly compactFile: boolean;
}

export type ChangeSettings = (changes: Partial<Settings>) => void;

const STORAGE_KEY = 'pairview-settings';
const DEFAULTS: Settings = Object.freeze({
  theme: 'dark',
  codeTheme: 'match',
  allFilesMode: 'diff',
  compactDiff: false,
  compactFile: true,
});

export function useSettings(): readonly [Settings, ChangeSettings] {
  const [settings, setSettings] = useState(readSettings);

  function change(changes: Partial<Settings>): void {
    const newSettings = { ...settings, ...changes };
    setSettings(newSettings);
    save(localStorage, STORAGE_KEY, newSettings);
  }

  return [settings, change];
}

export function getCodeTheme({ theme, codeTheme }: Settings): Theme {
  return codeTheme === 'match' ? theme : codeTheme;
}

function readSettings(): Settings {
  const saved = readSaved(localStorage, STORAGE_KEY) as Partial<Settings> | null;

  return { ...DEFAULTS, ...saved };
}
