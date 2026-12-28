import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:6017';

export default defineConfig({
  testMatch: '**/*.pw.ts',
  outputDir: '../node_modules/.cache/slider-results',
  use: { baseURL, channel: 'chrome', reducedMotion: 'no-preference' },
  webServer: {
    cwd: '..',
    command: 'pnpm exec vite --host 127.0.0.1 --port 6017 --strictPort',
    url: baseURL + '/tests/fixture.html',
  },
});
