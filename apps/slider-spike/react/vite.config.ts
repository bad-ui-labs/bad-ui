import { defineConfig } from 'vite';

export default defineConfig({
  cacheDir: 'node_modules/.vite-react',
  optimizeDeps: { entries: ['react/client.tsx'] },
  plugins: [
    {
      name: 'react-form-trial',
      configureServer(server): void {
        server.middlewares.use(async (req, res, next): Promise<void> => {
          if (req.url?.split('?')[0] !== '/') return next();
          try {
            const { render } = await server.ssrLoadModule('/react/server.tsx');

            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(render());
          } catch (error) {
            next(error);
          }
        });
      },
    },
  ],
});
