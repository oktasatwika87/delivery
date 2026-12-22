// Flat config - ESLint 9. Setiap workspace extend dari ini via extends array.
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '**/*.jsbundle',
      '**/android/**',
      '**/ios/**',
    ],
  },
  {
    files: ['**/*.{ts,tsx,js,mjs,cjs}'],
    extends: [...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      // Aturan impor tipe perlu tahu dekorator dipakai. Tanpa ini, kelas yang disuntikkan NestJS
      // dianggap tipe saja, dan --fix membuat injeksinya gagal saat backend dijalankan.
      parserOptions: {
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
      },
      globals: {
        // Browser
        window: 'readonly',
        document: 'readonly',
        console: 'readonly',
        // Node
        process: 'readonly',
        Buffer: 'readonly',
        // React Native
        __DEV__: 'readonly',
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
          fixStyle: 'inline-type-imports',
          disallowTypeAnnotations: false,
        },
      ],
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
      // == null sengaja boleh: menangkap null dan undefined sekaligus.
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'prefer-const': 'error',
    },
  },
  {
    // Test files: relax rules
    files: ['**/*.{test,spec}.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      'no-console': 'off',
    },
  },
  {
    // jest.mock dijalankan sebelum import, jadi isinya memakai require dan tiruannya memakai var.
    // Berkas konfigurasi masih CommonJS.
    files: [
      '**/*.{test,spec}.{ts,tsx}',
      '**/__mocks__/**/*.{ts,tsx}',
      '**/jest.setup.js',
      '**/*.config.js',
    ],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-unsafe-function-type': 'off',
      'no-var': 'off',
      'prefer-spread': 'off',
    },
  },
);