// @ts-check
import eslint from '@eslint/js';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import globals from 'globals';
import pluginSecurity from 'eslint-plugin-security';
import pluginSecurityNode from 'eslint-plugin-security-node';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['eslint.config.mjs'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  eslintPluginPrettierRecommended,
  // Same security checks Codacy runs, so findings show up locally too.
  pluginSecurity.configs.recommended,
  {
    plugins: { 'security-node': pluginSecurityNode },
    rules: {
      'security-node/detect-dangerous-redirects': 'error',
      // Off in Codacy too: flags every obj[key] lookup, almost all false alarms.
      'security/detect-object-injection': 'off',
    },
  },
  {
    // Codacy also runs the base no-unused-vars rule, which this config leaves
    // off (typescript-eslint replaces it). Its inline disable comments would
    // otherwise be reported as unused here (and stripped by --fix).
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      sourceType: 'commonjs',
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-unsafe-argument': 'warn',
      "prettier/prettier": ["error", { endOfLine: "auto" }],
    },
  },
);
