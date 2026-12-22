import { defineConfig } from '@playwright/test';
const baseURL = 'http://127.0.0.1:4174';
export default defineConfig({
  testMatch: '**/*.trial.ts',
  outputDir: '../dist/angular-results',
  use: { baseURL, channel: 'chrome' },
  webServer: { command: 'pnpm angular', cwd: '..', url: baseURL },
});
