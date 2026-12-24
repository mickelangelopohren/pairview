import { describe, expect, it } from 'vitest';
import {
  findPairview,
  type Computer,
} from '../../../../../../plugins/claude-code/launcher/find-pairview.mjs';

const THROUGH_CMD = {
  kind: 'program',
  command: 'cmd.exe',
  args: ['/d', '/s', '/c', 'pairview'],
};

const PLUGIN_SCRIPT = 'C:\\plugin\\node_modules\\pairview\\dist\\main.js';

function windowsWith(files: Readonly<Record<string, string>>, searchPath: string): Computer {
  return {
    platform: 'win32',
    searchPath,
    pluginScript: PLUGIN_SCRIPT,
    exists: (path) => path in files,
    readText: (path) => files[path] ?? '',
  };
}

describe('findPairview', () => {
  it.each(['linux', 'darwin', 'win32'] as const)(
    'prefers the copy installed with the plugin on %s',
    (platform) => {
      const files = {
        [PLUGIN_SCRIPT]: '',
        'C:\\npm\\pairview.cmd': String.raw`"%dp0%\main.js"`,
      };
      const computer = { ...windowsWith(files, 'C:\\npm'), platform };

      expect(findPairview(computer)).toEqual({ kind: 'script', path: PLUGIN_SCRIPT });
    },
  );

  it.each(['linux', 'darwin'] as const)('runs the pairview command itself on %s', (platform) => {
    const computer = { ...windowsWith({}, ''), platform };

    expect(findPairview(computer)).toEqual({ kind: 'program', command: 'pairview', args: [] });
  });

  it("finds the script npm's shim starts", () => {
    const shim = String.raw`endLocal & "%_prog%"  "%dp0%\node_modules\pairview\dist\main.js" %*`;
    const computer = windowsWith({ 'C:\\npm\\pairview.cmd': shim }, 'C:\\other;;C:\\npm');

    expect(findPairview(computer)).toEqual({
      kind: 'script',
      path: 'C:\\npm\\node_modules\\pairview\\dist\\main.js',
    });
  });

  it("finds the script pnpm's shim starts", () => {
    const shim = [
      String.raw`@IF EXIST "%~dp0\node.exe" (`,
      String.raw`  "%~dp0\node.exe"  "%~dp0\global\5\pairview\dist\main.js" %*`,
    ].join('\r\n');
    const computer = windowsWith({ 'C:\\pnpm\\pairview.cmd': shim }, 'C:\\pnpm');

    expect(findPairview(computer)).toEqual({
      kind: 'script',
      path: 'C:\\pnpm\\global\\5\\pairview\\dist\\main.js',
    });
  });

  it("follows yarn's shim to the shim it calls", () => {
    const files = {
      'C:\\yarn\\bin\\pairview.cmd': String.raw`@"%~dp0\..\global\.bin\pairview.cmd"   %*`,
      'C:\\yarn\\global\\.bin\\pairview.cmd': String.raw`"%_prog%"  "%dp0%\..\pairview\dist\main.js" %*`,
    };

    expect(findPairview(windowsWith(files, 'C:\\yarn\\bin'))).toEqual({
      kind: 'script',
      path: 'C:\\yarn\\global\\pairview\\dist\\main.js',
    });
  });

  it("runs bun's pairview.exe itself", () => {
    const computer = windowsWith({ 'C:\\bun\\pairview.exe': '' }, 'C:\\bun');

    expect(findPairview(computer)).toEqual({
      kind: 'program',
      command: 'C:\\bun\\pairview.exe',
      args: [],
    });
  });

  it('uses the first pairview on PATH', () => {
    const files = {
      'C:\\first\\pairview.cmd': String.raw`"%dp0%\first.js"`,
      'C:\\second\\pairview.cmd': String.raw`"%dp0%\second.js"`,
    };

    expect(findPairview(windowsWith(files, 'C:\\first;C:\\second'))).toEqual({
      kind: 'script',
      path: 'C:\\first\\first.js',
    });
  });

  it('says that pairview is missing when it is not on PATH', () => {
    expect(findPairview(windowsWith({}, 'C:\\npm'))).toEqual({ kind: 'missing' });
  });

  it.each([
    ['has a shim that names no script', { 'C:\\odd\\pairview.cmd': '@call other %*' }],
    ['has a shim that calls itself', { 'C:\\odd\\pairview.cmd': '"%~dp0\\pairview.cmd" %*' }],
    ['has a shim that calls a missing one', { 'C:\\odd\\pairview.cmd': '"%~dp0\\gone.cmd" %*' }],
  ])('leaves it to cmd.exe when pairview %s', (_case, files) => {
    expect(findPairview(windowsWith(files, 'C:\\odd'))).toEqual(THROUGH_CMD);
  });
});
