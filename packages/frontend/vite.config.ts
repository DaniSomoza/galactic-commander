import { defineConfig, configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
// TODO: change to node 22.10 and remove dotenv
import dotenv from 'dotenv'

dotenv.config({ path: resolve(__dirname, '../../.env') })

export default defineConfig({
  plugins: [react()],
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
