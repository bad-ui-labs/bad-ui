import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173';

export default defineConfig({
  testMatch: '**/*.e2e.ts',
  outputDir: 'dist/results',
  use: { baseURL, channel: 'chrome', hasTouch: true },
  webServer: {
    command: 'pnpm exec vite --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    url: baseURL,
  },
});
