import { defineConfig } from 'vite';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  build: {
    rolldownOptions: { input: ['index.html', 'native.html', 'animation.html'] },
  },
});
