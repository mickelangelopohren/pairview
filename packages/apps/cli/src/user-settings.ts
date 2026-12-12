import type { SettingsFile } from './settings-file.js';

export type Settings = Readonly<{
  askBeforeEnding: boolean;
  askBeforeEndingWithUnsentComments: boolean;
}>;

const DEFAULT_SETTINGS: Settings = Object.freeze({
  askBeforeEnding: true,
  askBeforeEndingWithUnsentComments: true,
});

export class UserSettings {
  constructor(private readonly settingsFile: SettingsFile) {}

  read(): Settings {
    const saved = this.settingsFile.read();

    return {
      askBeforeEnding: readYesOrNo(saved.askBeforeEnding, DEFAULT_SETTINGS.askBeforeEnding),
      askBeforeEndingWithUnsentComments: readYesOrNo(
        saved.askBeforeEndingWithUnsentComments,
        DEFAULT_SETTINGS.askBeforeEndingWithUnsentComments,
      ),
    };
  }

  change(changes: Partial<Settings>): Settings {
    this.settingsFile.save(changes);

    return this.read();
  }
}

function readYesOrNo(saved: unknown, fallback: boolean): boolean {
  return typeof saved === 'boolean' ? saved : fallback;
}
