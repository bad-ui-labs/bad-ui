import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rolldownOptions: {
      input: [
        'index.html',
        'native.html',
        'animation.html',
        'angular/library.html',
        'react/library.html',
      ],
    },
  },
});
