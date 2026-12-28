# Web Components Storybook

After `pnpm install --frozen-lockfile`, use the workspace root commands.

| Command                | Nx target         | Result                                                                                |
| ---------------------- | ----------------- | ------------------------------------------------------------------------------------- |
| `pnpm storybook`       | `storybook:serve` | Open the [local catalog](http://127.0.0.1:6006).                                      |
| `pnpm storybook:build` | `storybook:build` | Type-check the app and build the static site in `apps/storybook/dist/storybook`.      |
| `pnpm storybook:test`  | `storybook:e2e`   | Build or restore the site, serve it on port 6016 and run Playwright in Google Chrome. |

Open **Controls → Slingshot Slider**. In Default, change Track and Force,
then drag or aim with the arrows and press Enter. Watch the committed value,
preview, change count and last event (FR-002). Disabled rejects input (FR-004).
Invalid uses native custom validity until you land at 60 or higher (FR-006).

In Reset or Interrupted, press End and Enter, then click Reset or Write 25
before landing. Reset restores 50 (FR-005). The host write wins without a
change event (FR-003, FR-008). Reduced motion skips the flight.

The [catalog config](.storybook/main.ts) discovers stories alongside the
[library element](../../libs/components/src/slingshot-slider/slingshot-slider.stories.ts). The glob
crosses project boundaries. When adding story sources, update the type-check
patterns in [tsconfig.json](tsconfig.json) and the Nx dependencies in
[project.json](project.json). Nx hashes both projects, the base tsconfig and
the workspace lockfile. It restores the static output on a cache hit.
The catalog reads library source directly. The [package build](../../libs/components/tsconfig.json)
starts at the production entry point and excludes stories from its import graph.

CI checks the affected build. The dev server and local Chrome tests run
uncached. No deployment is configured.
