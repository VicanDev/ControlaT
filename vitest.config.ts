import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: 'local-test-key',
    },
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    setupFiles: ['src/services/agents/__tests__/setup.ts'],
  },
})
