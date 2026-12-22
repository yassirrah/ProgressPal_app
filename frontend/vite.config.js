import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Unit tests live next to the code; the browser tests in e2e/ are run by Playwright.
  test: { include: ['src/**/*.test.js'] },
})
