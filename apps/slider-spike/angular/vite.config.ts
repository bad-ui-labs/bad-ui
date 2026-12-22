import { defineConfig } from 'vite';
export default defineConfig({
  cacheDir: 'node_modules/.vite-angular',
  optimizeDeps: { entries: ['angular/client.ts'] },
  plugins: [
    {
      name: 'angular-form-trial',
      configureServer(server) {
        server.middlewares.use('/angular', async (req, res, next) => {
          if (req.url !== '/') return next();
          try {
            const { render } = await server.ssrLoadModule('/angular/server.ts');
            const html = await render();
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(html);
          } catch (error) {
            next(error);
          }
        });
      },
    },
  ],
});
