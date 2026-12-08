import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';

const APP_FOLDER = 'pairview';

export function findConfigFolder(): string {
  const userFolder = findUserConfigFolder();

  return join(userFolder, APP_FOLDER);
}

function findUserConfigFolder(): string {
  const { APPDATA, XDG_CONFIG_HOME } = process.env;
  const home = homedir();

  if (process.platform === 'win32') return APPDATA ?? join(home, 'AppData', 'Roaming');
  if (process.platform === 'darwin') return join(home, 'Library', 'Application Support');

  // A relative folder could end up inside a reviewed project.
  const isUsable = XDG_CONFIG_HOME !== undefined && isAbsolute(XDG_CONFIG_HOME);

  return isUsable ? XDG_CONFIG_HOME : join(home, '.config');
}
