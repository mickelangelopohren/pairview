export const IS_WINDOWS = process.platform === 'win32';

// Windows does not allow characters such as a line break, " or * in file names.
export function outsideWindows<Value>(
  files: Readonly<Record<string, Value>>,
): Readonly<Record<string, Value>> {
  return IS_WINDOWS ? {} : files;
}

// Creating hundreds of files, or many projects, takes seconds on Windows.
export const SLOW_SETUP_TIMEOUT_MS = 30_000;
