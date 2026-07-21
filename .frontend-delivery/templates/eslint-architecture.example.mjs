// Merge these examples into the project's existing ESLint flat config.
// Requires eslint-plugin-import. Adapt paths; do not add a second ESLint configuration.
export const frontendArchitectureRules = {
  'import/no-cycle': ['error', { maxDepth: 1 }],
  'import/no-restricted-paths': [
    'error',
    {
      zones: [
        // Feature/domain code must not import the app/router composition layer.
        { target: './src/features', from: './src/app' },
        { target: './src/modules', from: './src/app' },
        // Shared code must not import business features.
        {
          target: ['./src/components', './src/shared', './src/lib', './src/utils'],
          from: ['./src/features', './src/modules', './src/app'],
        },
      ],
    },
  ],
};
