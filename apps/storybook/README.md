# Web Components Storybook

After `pnpm install --frozen-lockfile`, use the workspace root commands.

| Command                | Nx target         | Result                                                                                |
| ---------------------- | ----------------- | ------------------------------------------------------------------------------------- |
| `pnpm storybook`       | `storybook:serve` | Open the [local catalog](http://127.0.0.1:6006).                                      |
| `pnpm storybook:build` | `storybook:build` | Type-check the app and build the static site in `apps/storybook/dist/storybook`.      |
| `pnpm storybook:test`  | `storybook:e2e`   | Build or restore the site, serve it on port 6016 and run Playwright in Google Chrome. |

Use the [motion trial](../slider-spike/animation.md) to compare timing,
visual impact and energy loss with the same launch.

The [catalog config](.storybook/main.ts) discovers stories alongside the
[Slingshot Slider prototype](../slider-spike/README.md#storybook). The glob
crosses project boundaries. When adding story sources, update the type-check
patterns in [tsconfig.json](tsconfig.json) and the Nx dependencies in
[project.json](project.json). Nx hashes both projects, the base tsconfig and
the workspace lockfile. It restores the static output on a cache hit.
The catalog reads source directly and does not need the demo build.

CI checks the affected build. The dev server and local Chrome tests run
uncached. No deployment is configured.
