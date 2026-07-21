// Copy and adapt this file to the repository root only when dependency-cruiser is approved.
// Replace folder expressions with the project's real architecture.
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: { pathNot: 'node_modules' },
      to: { circular: true },
    },
    {
      name: 'no-unresolved',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'no-production-to-tests',
      severity: 'error',
      from: { path: '^src/', pathNot: '(^|/)(__tests__|testing|test)/' },
      to: { path: '(^|/)(__tests__|testing|test)/' },
    },
    {
      name: 'no-feature-to-app',
      severity: 'error',
      from: { path: '^src/(features|modules)/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'no-shared-to-features',
      severity: 'error',
      from: { path: '^src/(components|shared|lib|utils|hooks)/' },
      to: { path: '^src/(features|modules)/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
  },
};
