import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'app/vendor/', 'app/sw.js'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.node },
    },
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }] },
  },
  {
    files: ['app/**/*.{js,mjs}'],
    languageOptions: {
      globals: { ...globals.browser, Vue: 'readonly' },
    },
  },
  {
    files: ['tests/e2e/**/*.mjs'],
    languageOptions: {
      globals: { ...globals.browser },
    },
  },
];
