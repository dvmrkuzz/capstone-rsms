import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import * as eslintConfig from 'eslint/config'

export default eslintConfig.defineConfig([
  eslintConfig.globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    // Codacy also runs the base no-unused-vars rule, which this config leaves
    // off (typescript-eslint replaces it). Its inline disable comments would
    // otherwise be reported as unused here (and stripped by --fix).
    linterOptions: { reportUnusedDisableDirectives: 'off' },
  },
])
