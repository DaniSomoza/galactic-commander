import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import prettierRecommended from 'eslint-plugin-prettier/recommended'

// backend packages (the frontend has its own packages/frontend/eslint.config.js)
export default tseslint.config(
  { ignores: ['**/dist/', '**/node_modules/', '**/coverage/', 'packages/frontend/'] },
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, prettierRecommended],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node }
    },
    rules: {
      'prettier/prettier': 'error'
    }
  },
  { rules: { curly: ['error', 'all'] } }
)
