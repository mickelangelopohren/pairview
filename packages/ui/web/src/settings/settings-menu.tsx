import { useRef, type ReactElement, type ToggleEvent } from 'react';
import { Icon } from '../common/icon.js';
import { Segmented } from '../common/segmented.js';
import type { CodeMode } from '../file/file-source.js';
import type { EndingSettings } from '../review/review-session.js';
import type { ChangeSettings, Settings, Theme } from './settings.js';

const MENU_ID = 'settings-menu';
const MENU_GAP = 6;
const MODE_OPTIONS = Object.freeze([
  { value: 'diff', label: 'Diff' },
  { value: 'file', label: 'File' },
] as const);

interface SettingsMenuProps {
  readonly settings: Settings;
  readonly endingSettings: EndingSettings;
  readonly onChange: ChangeSettings;
  readonly onChangeAllFilesMode: (mode: CodeMode) => void;
  readonly onChangeEndingSettings: (changes: Partial<EndingSettings>) => void;
}

export function SettingsMenu(props: SettingsMenuProps): ReactElement {
  const { settings, endingSettings, onChange, onChangeEndingSettings } = props;
  const button = useRef<HTMLButtonElement>(null);

  function placeUnderButton(event: ToggleEvent<HTMLDivElement>): void {
    if (event.newState !== 'open' || button.current === null) return;

    const { bottom, right } = button.current.getBoundingClientRect();
    const { style } = event.currentTarget;
    style.top = `${String(bottom + MENU_GAP)}px`;
    style.right = `${String(window.innerWidth - right)}px`;
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className="settings-button"
        popoverTarget={MENU_ID}
        aria-label="Settings"
        title="Settings"
      >
        <Icon name="settings" />
      </button>
      <div id={MENU_ID} popover="auto" className="menu" onBeforeToggle={placeUnderButton}>
        <div className="menu-row">
          Show all files as
          <Segmented
            label="Show all files as"
            value={settings.allFilesMode}
            options={MODE_OPTIONS}
            onChange={props.onChangeAllFilesMode}
          />
        </div>
        <label>
          Theme
          <select
            value={settings.theme}
            onChange={(event) => {
              onChange({ theme: event.target.value as Theme });
            }}
          >
            <ThemeOptions />
          </select>
        </label>
        <label>
          Code theme
          <select
            value={settings.codeTheme}
            onChange={(event) => {
              onChange({ codeTheme: event.target.value as Settings['codeTheme'] });
            }}
          >
            <option value="match">Match page</option>
            <ThemeOptions />
          </select>
        </label>
        <label>
          Compact lines in Diff
          <input
            type="checkbox"
            checked={settings.compactDiff}
            onChange={(event) => {
              onChange({ compactDiff: event.target.checked });
            }}
          />
        </label>
        <label>
          Compact lines in File
          <input
            type="checkbox"
            checked={settings.compactFile}
            onChange={(event) => {
              onChange({ compactFile: event.target.checked });
            }}
          />
        </label>
        <label>
          Ask before ending a review
          <input
            type="checkbox"
            checked={endingSettings.askBeforeEnding}
            onChange={(event) => {
              onChangeEndingSettings({ askBeforeEnding: event.target.checked });
            }}
          />
        </label>
        <label>
          Ask before ending a review with unsent comments
          <input
            type="checkbox"
            checked={endingSettings.askBeforeEndingWithUnsentComments}
            onChange={(event) => {
              onChangeEndingSettings({ askBeforeEndingWithUnsentComments: event.target.checked });
            }}
          />
        </label>
      </div>
    </>
  );
}

function ThemeOptions(): ReactElement {
  return (
    <>
      <option value="dark">Dark</option>
      <option value="dimmed">Dark dimmed</option>
      <option value="light">Light</option>
    </>
  );
}
