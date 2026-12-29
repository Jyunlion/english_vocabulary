import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 60_000,
  forbidOnly: true,
  use: { baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:8080', screenshot: 'only-on-failure', timezoneId: 'Asia/Taipei' },
  projects: [
    { name: 'chromium', use: devices['Pixel 7'] },
    { name: 'webkit', use: devices['iPhone 15'] },
  ],
})
