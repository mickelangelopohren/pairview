export const IS_WINDOWS = process.platform === 'win32';

// Windows does not allow characters such as a line break, " or * in file names.
export function outsideWindows<Value>(
  files: Readonly<Record<string, Value>>,
): Readonly<Record<string, Value>> {
  return IS_WINDOWS ? {} : files;
}
