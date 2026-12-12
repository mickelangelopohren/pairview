import type { SettingsFile } from './settings-file.js';

export type Settings = Readonly<{
  askBeforeEndingWithUnsentComments: boolean;
}>;

const DEFAULT_SETTINGS: Settings = Object.freeze({
  askBeforeEndingWithUnsentComments: true,
});

export class UserSettings {
  constructor(private readonly settingsFile: SettingsFile) {}

  read(): Settings {
    const { askBeforeEndingWithUnsentComments } = this.settingsFile.read();

    if (typeof askBeforeEndingWithUnsentComments !== 'boolean') return DEFAULT_SETTINGS;

    return { askBeforeEndingWithUnsentComments };
  }

  change(changes: Settings): Settings {
    this.settingsFile.save(changes);

    return this.read();
  }
}
