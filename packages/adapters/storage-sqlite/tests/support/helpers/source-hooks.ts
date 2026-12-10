import { registerHooks } from 'node:module';

const BUILT_EXTENSION = '.js';
const SOURCE_EXTENSION = '.ts';

// Lets a plain Node process run the source: its files import each other as .js, which exists
// only once built.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      const isMissingBuiltFile =
        specifier.endsWith(BUILT_EXTENSION) &&
        error instanceof Error &&
        'code' in error &&
        error.code === 'ERR_MODULE_NOT_FOUND';

      if (!isMissingBuiltFile) throw error;

      const sourceSpecifier = specifier.slice(0, -BUILT_EXTENSION.length) + SOURCE_EXTENSION;

      return nextResolve(sourceSpecifier, context);
    }
  },
});
