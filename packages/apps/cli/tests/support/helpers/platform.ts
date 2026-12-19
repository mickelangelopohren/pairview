// Windows has no Unix permission bits. There Pairview's files are in the user's AppData folder,
// which only that user can read.
export const HAS_PERMISSION_BITS = process.platform !== 'win32';
