import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  workers: 3,
  use: {
    baseURL: 'http://localhost:5173',
    channel: 'chrome', // Uses the installed Chrome: no browser download.
    viewport: { width: 1344, height: 756 },
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
  },
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true },
})
