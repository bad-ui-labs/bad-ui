import { defineConfig } from 'vite';

export default defineConfig({
  cacheDir: 'node_modules/.vite-react',
  optimizeDeps: { entries: ['react/client.tsx'] },
  plugins: [
    {
      name: 'react-form-trial',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url !== '/') return next();
          res.writeHead(302, { Location: '/react' });
          res.end();
        });
        server.middlewares.use('/react', async (req, res, next) => {
          if (req.url !== '/') return next();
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
