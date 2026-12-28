import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:6017';

export default defineConfig({
  testMatch: '**/*.pw.ts',
  outputDir: '../node_modules/.cache/slider-results',
  use: { baseURL, reducedMotion: 'no-preference' },
  projects: [
    { name: 'chrome', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'firefox', use: { browserName: 'firefox' }, grepInvert: /@chrome-only/ },
    { name: 'webkit', use: { browserName: 'webkit' }, grepInvert: /@chrome-only/ },
  ],
  webServer: {
    cwd: '..',
    command: 'pnpm exec vite --host 127.0.0.1 --port 6017 --strictPort',
    url: baseURL + '/tests/fixture.html',
  },
});
