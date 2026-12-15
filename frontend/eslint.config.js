import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      '**/._*',
      'dist/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: ['vite.config.ts', 'playwright.config.ts', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    // Kokonut's MIT source uses refs as animation state and performs a mount-time
    // sync. Keep the upstream implementations intact and scope these exceptions here.
    files: [
      'src/components/kokonutui/apple-activity-card.tsx',
      'src/components/kokonutui/empty-state.tsx',
      'src/components/kokonutui/liquid-slider.tsx',
      'src/components/kokonutui/metric-card.tsx',
      'src/components/kokonutui/save-status.tsx',
      'src/components/kokonutui/smooth-drawer.tsx',
      'src/components/kokonutui/smooth-tab.tsx',
    ],
    rules: {
      'react-hooks/exhaustive-deps': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  {
    // shadcn's button module intentionally exports its variants for reuse.
    files: ['src/components/ui/button.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
)
