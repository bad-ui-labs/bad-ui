import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4180';

export default defineConfig({
  testDir: '../../libs/components/tests',
  testMatch: 'framework.integration.ts',
  outputDir: 'node_modules/.cache/results',
  use: { baseURL, channel: 'chrome', reducedMotion: 'no-preference' },
  webServer: {
    command: 'pnpm exec vite preview --host 127.0.0.1 --port 4180 --strictPort',
    url: baseURL,
  },
});
