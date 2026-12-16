import { describe, expect, it } from 'vitest';
import { renderHook } from 'vitest-browser-react';
import { getCodeTheme, useSettings, type Settings } from '../../../src/settings/settings.js';

const DEFAULTS: Settings = Object.freeze({
  theme: 'dark',
  codeTheme: 'match',
  allFilesMode: 'diff',
  compactDiff: false,
  compactFile: true,
});

describe('useSettings', () => {
  it('starts with the defaults', async () => {
    const { result } = await renderHook(() => useSettings());

    expect(result.current[0]).toEqual(DEFAULTS);
  });

  it('remembers changes', async () => {
    const first = await renderHook(() => useSettings());

    await first.act(() => {
      first.result.current[1]({ theme: 'light' });
    });
    const second = await renderHook(() => useSettings());

    expect(first.result.current[0].theme).toBe('light');
    expect(second.result.current[0]).toEqual({ ...DEFAULTS, theme: 'light' });
  });

  it('uses the defaults when the saved settings are damaged', async () => {
    localStorage.setItem('pairview-settings', '{damaged');

    const { result } = await renderHook(() => useSettings());

    expect(result.current[0]).toEqual(DEFAULTS);
  });
});

describe('getCodeTheme', () => {
  it('follows the page by default', () => {
    expect(getCodeTheme({ ...DEFAULTS, theme: 'light' })).toBe('light');
  });

  it('can differ from the page', () => {
    expect(getCodeTheme({ ...DEFAULTS, theme: 'light', codeTheme: 'dimmed' })).toBe('dimmed');
  });
});
