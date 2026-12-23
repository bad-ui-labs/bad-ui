import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4177';
export default defineConfig({
  testMatch: '**/*.trial.ts',
  outputDir: '../dist/react-results',
  use: { baseURL, channel: 'chrome' },
  webServer: {
    command:
      'pnpm exec vite --config react/vite.config.ts --host 127.0.0.1 --port 4177 --strictPort --bypass-lock',
    cwd: '..',
    url: baseURL + '/react',
  },
});
