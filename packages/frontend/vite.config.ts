import { defineConfig, configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  // the VITE_* variables are loaded by Vite from the .env file of the monorepo root
  envDir: resolve(__dirname, '../..'),
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    exclude: [...configDefaults.exclude, 'node_modules'],
    coverage: {
      provider: 'istanbul',
      reporter: ['json', 'lcov', 'text'],
      reportsDirectory: './coverage'
    }
  }
})
