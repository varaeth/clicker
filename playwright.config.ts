import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  timeout: 240_000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173/clicker/',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: process.env.PLAYWRIGHT_CHANNEL
    ? [{ name: process.env.PLAYWRIGHT_CHANNEL, use: { browserName: 'chromium', channel: process.env.PLAYWRIGHT_CHANNEL } }]
    : [
      { name: 'chromium', use: { browserName: 'chromium' } },
      { name: 'firefox', use: { browserName: 'firefox' } },
      { name: 'webkit', use: { browserName: 'webkit' } },
    ],
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort --base /clicker/',
    url: 'http://127.0.0.1:4173/clicker/',
    reuseExistingServer: false,
  },
});
