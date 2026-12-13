import { describe, expect, it } from 'vitest';
import { listBrowserCommands } from '../../../src/page/open-in-browser.js';

function listCommandNames(browser: string | undefined, platform: NodeJS.Platform): string[] {
  return listBrowserCommands(browser, platform).map(({ command }) => command);
}

describe('listBrowserCommands', () => {
  it('tries the browser the user chose first', () => {
    expect(listCommandNames('firefox', 'linux')).toEqual(['firefox', 'wslview', 'xdg-open']);
  });

  it('opens with wslview, then xdg-open, on Linux and WSL', () => {
    expect(listCommandNames(undefined, 'linux')).toEqual(['wslview', 'xdg-open']);
  });

  it('opens with open on macOS', () => {
    expect(listCommandNames(undefined, 'darwin')).toEqual(['open']);
  });

  it('ignores an empty BROWSER', () => {
    expect(listCommandNames('', 'linux')).toEqual(['wslview', 'xdg-open']);
  });
});
