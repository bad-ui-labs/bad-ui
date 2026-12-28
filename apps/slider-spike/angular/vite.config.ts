import { defineConfig } from 'vite';
import { angularJitApplicationTransform } from '@angular/compiler-cli';
import ts from 'typescript';

export default defineConfig({
  cacheDir: 'node_modules/.vite-angular',
  optimizeDeps: { entries: ['angular/client.ts'] },
  plugins: [
    {
      name: 'angular-signal-metadata',
      enforce: 'pre',
      transform(_, id): string | undefined {
        if (!id.endsWith('/angular/signal-slider.ts')) return;
        // Vite's TypeScript transform alone does not emit model/input/output metadata.
        const program = ts.createProgram([id], {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ESNext,
          moduleResolution: ts.ModuleResolutionKind.Bundler,
          experimentalDecorators: true,
          skipLibCheck: true,
        });
        let code = '';

        program.emit(
          program.getSourceFile(id),
          (_, js): void => {
            code = js;
          },
          undefined,
          false,
          { before: [angularJitApplicationTransform(program)] },
        );

        return code;
      },
    },
    {
      name: 'angular-form-trial',
      configureServer(server): void {
        server.middlewares.use(async (req, res, next): Promise<void> => {
          if (req.url?.split('?')[0] !== '/') return next();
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
