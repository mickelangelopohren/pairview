import { registerHooks, type ResolveHookSync } from 'node:module';

const BUILT_EXTENSION = '.js';
const SOURCE_EXTENSION = '.ts';
const MODULE_NOT_FOUND = 'ERR_MODULE_NOT_FOUND';

// Lets a plain Node process run the source: its files import each other as .js, which exists
// only once built.
const resolveSource: ResolveHookSync = (specifier, context, nextResolve) => {
  try {
    return nextResolve(specifier, context);
  } catch (error) {
    if (!isMissingBuiltFile(specifier, error)) throw error;

    return nextResolve(toSourceSpecifier(specifier), context);
  }
};

function isMissingBuiltFile(specifier: string, error: unknown): boolean {
  const isNotFound = error instanceof Error && 'code' in error && error.code === MODULE_NOT_FOUND;

  return isNotFound && specifier.endsWith(BUILT_EXTENSION);
}

function toSourceSpecifier(specifier: string): string {
  const withoutExtension = specifier.slice(0, -BUILT_EXTENSION.length);

  return `${withoutExtension}${SOURCE_EXTENSION}`;
}

registerHooks({ resolve: resolveSource });
