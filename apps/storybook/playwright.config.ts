import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:6016';

export default defineConfig({
  testMatch: '**/storybook.pw.ts',
  outputDir: 'dist/storybook-results',
  use: { baseURL, channel: 'chrome', reducedMotion: 'no-preference' },
  webServer: {
    command:
      'pnpm exec vite preview --outDir dist/storybook --host 127.0.0.1 --port 6016 --strictPort',
    url: baseURL,
  },
});
