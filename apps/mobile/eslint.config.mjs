import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';
import baseConfig from '../../eslint.config.mjs';

export default tseslint.config(
  ...baseConfig,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}', 'App.tsx', 'index.js'],
    rules: {
      // React Native punya pola async yang sering perlu any
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
);
