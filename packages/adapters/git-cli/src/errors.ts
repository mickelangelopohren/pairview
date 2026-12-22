const MISSING_FILE_CODES = new Set(['ENOENT', 'ENOTDIR']);

export function isMissingFile(error: unknown): boolean {
  return MISSING_FILE_CODES.has(getErrorCode(error));
}

export function isAccessDenied(error: unknown): boolean {
  return ['EACCES', 'EPERM'].includes(getErrorCode(error));
}

export function getErrorCode(error: unknown): string {
  if (!(error instanceof Error) || !('code' in error)) return '';

  return String(error.code);
}
