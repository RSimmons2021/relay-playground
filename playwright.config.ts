import { defineConfig } from '@playwright/test'
const external = process.env.BASE_URL
export default defineConfig({
  testDir: 'tests',
  workers: 1,
  use: {
    baseURL: external || 'http://127.0.0.1:4173',
    channel: process.env.CHROME_CHANNEL,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: external
    ? undefined
    : {
        command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
        url: 'http://127.0.0.1:4173',
        timeout: 60000,
      },
})
