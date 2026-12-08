/**
 * Architecture rules for Pairview (see docs/adr/0001-hexagonal-architecture.md).
 * CI fails when any of these is broken.
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'core-is-pure',
      comment:
        'core holds the domain and use cases. It imports nothing outside itself: no Node built-ins, no npm packages, no other workspace packages.',
      severity: 'error',
      from: { path: '^packages/core/src/' },
      to: { pathNot: '^packages/core/src/' },
    },
    {
      name: 'adapters-do-not-import-apps-or-ui',
      comment: 'Adapters implement core ports. They never depend on shells or the UI.',
      severity: 'error',
      from: { path: '^packages/adapters/' },
      to: { path: '^packages/(apps|ui)/' },
    },
    {
      name: 'shared-only-imports-core',
      comment:
        'shared is the API contract. Both the server and the web app must be able to use it.',
      severity: 'error',
      from: { path: '^packages/shared/' },
      to: { path: '^packages/(adapters|apps|ui)/' },
    },
    {
      name: 'no-circular',
      comment: 'Circular imports hide unclear responsibilities.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    // Not `exclude`: that would also hide imports of packages that resolve to a dist folder.
    doNotFollow: { path: '(^|/)(node_modules|dist|coverage)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['@pairview/source', 'import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
    },
  },
};
