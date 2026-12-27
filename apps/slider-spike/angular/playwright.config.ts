import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4175';

export default defineConfig({
  testMatch: '**/*.trial.ts',
  outputDir: '../dist/angular-results',
  use: { baseURL, channel: 'chrome' },
  webServer: {
    command:
      'pnpm exec vite --config angular/vite.config.ts --host 127.0.0.1 --port 4175 --strictPort --bypass-lock',
    cwd: '..',
    url: baseURL,
  },
});
