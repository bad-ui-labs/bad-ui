# Development workflow

The maintainer sets the scope and decides when to merge. AI can implement
changes, run checks and open pull requests under the [working agreement](AGENTS.md).
Use English for repository content.

## Set up a checkout

With Git and nvm available, run these commands from the repository root.

```sh
nvm install
corepack enable pnpm
pnpm install --frozen-lockfile
pnpm exec nx show projects
```

Use the versions in [.nvmrc](.nvmrc) and [package.json](package.json).
The install sets up Husky. In an existing checkout, run `pnpm run prepare`
if the hooks are missing.

## From issue to pull request

1. Read the issue and agree on a testable outcome. Reference relevant
   [requirements](docs/requirements.md) for controls. Check for local edits
   before switching branches.
2. Start from up-to-date `main`. Name the branch `<type>/<issue>-<short-name>`,
   for example `docs/9-development-workflow`.
3. Keep changes focused and review the staged diff. Use Conventional Commits,
   for example `docs: describe the review workflow`. Husky checks staged
   files and the commit message. Inspect any automatic fixes before pushing.
4. Run the checks below. Open a PR against `main` with a Conventional Commit
   title. Describe the problem, the change, verification and remaining risks.
   Use a closing keyword only if merging the PR completes the issue.

For example, the PR for this workflow can include the following passage.

> Closes #9
>
> Document the development workflow and protect main. Verify that GitHub
> marks the workspace check as required on this pull request.

## Verify locally

Run the full checks from the root.

```sh
pnpm format:check
pnpm exec nx run-many -t lint test:types check:templates test build e2e --output-style=static
git diff --cached --check
```

On a PR, [CI](.github/workflows/ci.yml) checks formatting across the workspace
and runs Nx targets for affected projects. Pushes to main and manual runs
check all projects. Investigate failures before retrying.

The `@nx/eslint` plugin infers lint targets for projects under `apps` and
`libs`. The root target covers the remaining files. Use `pnpm lint` for a
direct, uncached workspace check. Keep shared rules under `tools/eslint/`.
The `lintShared` input in [nx.json](nx.json) includes these rules, the flat
config and the base tsconfig in each lint cache key. When adding a project,
check that `pnpm exec nx show projects --with-target=lint` includes it.

The shared `default` input includes `nodeRuntime`. Changing `.nvmrc` selects
projects for affected checks. The output of `node --version` also contributes
to the cache key. Include `nodeRuntime` when replacing `default` with a custom
source list for a Node-dependent target.

### Components library

Install Google Chrome locally. From the repository root, install the matching
Playwright browser builds after initial setup and Playwright upgrades.

```sh
pnpm --dir libs/components exec playwright install firefox webkit
```

On Linux, add `--with-deps` after `install` to include system dependencies.
Run the library checks from the repository root.

```sh
pnpm exec nx run components:build
pnpm exec nx run components:test
pnpm exec nx run components:e2e
pnpm exec nx run-many -p components -t lint test:types test build e2e
pnpm exec nx show projects --affected --files=libs/components/src/slingshot-slider/index.ts
```

The private [components package](libs/components/package.json) emits browser
ES modules and declarations in `libs/components/dist/`. List production entries
in [tsconfig.json](libs/components/tsconfig.json). Keep tests and stories
outside their import graph. Each compilation clears the package's dedicated
`dist/` directory first. Nx restores the declared output on a build cache hit.

`components:test` builds the package, checks the consumer types and motion
model in Node, and caches the results. `components:e2e` runs Playwright against
the built slider in Chrome, Firefox and WebKit on every invocation. To focus
on one browser after building, run `pnpm --dir libs/components run e2e --project=webkit`
or select `chrome` or `firefox`. See the [accessibility audit](docs/research/slingshot-slider-accessibility.md)
for browser-specific coverage.

To try the library after building,
run `pnpm --dir libs/components exec vite --host 127.0.0.1 --port 6017 --strictPort`
and open [the browser fixture](http://127.0.0.1:6017/tests/fixture.html).
Rebuild after source changes. The fixture imports
`@bad-ui-labs/components/slingshot-slider` and uses automatic registration.
Packed consumer checks belong to [#38](https://github.com/bad-ui-labs/bad-ui/issues/38).

### Framework examples

Run either private application from the workspace root. Nx builds the
components package before starting Vite. Rebuild the package after changing
the element and reload the page.

| Application                                            | Command                                  | Local URL                         |
| ------------------------------------------------------ | ---------------------------------------- | --------------------------------- |
| [Angular Reactive Forms](apps/angular-example/main.ts) | `pnpm exec nx run angular-example:serve` | [Angular](http://127.0.0.1:4180/) |
| [React JSX](apps/react-example/main.tsx)               | `pnpm exec nx run react-example:serve`   | [React](http://127.0.0.1:4181/)   |

Stop the dev servers before running the browser tests on the same ports.
Use `pnpm exec nx run-many -p angular-example react-example -t check:templates build e2e`
to check the Angular templates and exercise both compiled applications
in Chrome. Each uses the public slider subpath and the same
[form test](libs/components/tests/framework.integration.ts).
Keep the original [comparison experiment](apps/slider-spike/README.md)
independent of library changes.

### Readability

Declare return types on TypeScript function declarations, methods, getters
and standalone arrows, including reusable test helpers. Inline callbacks,
explicitly typed function expressions and arrows returning a direct
`as const` assertion can omit the annotation.
Use `void` for side effects and `Promise<void>`
for asynchronous work without a result. Name reusable object types.
TypeScript constructors and setters have no return annotation.

Group initial inputs and dependencies, then the work, then the result.
ESLint requires a blank line after a group of variable declarations and
before a return following another statement. Keep related declarations
together. Use early guards and declare derived values near their first use.
Avoid moving a read ahead of an action that changes its value.

In tests, separate setup, action and assertions with blank lines. For a
sequence of interactions, keep each action next to its own assertion group.
ESLint separates direct `expect` and `expect.soft` assertions, including
`await` and `.not` variants, from other statements. Keep consecutive
assertions together.
Omit empty phases and redundant section comments.

Keep functions focused on one task. Name values by purpose and include units
where ambiguous. Explain why a timing constraint, calculation or workaround
matters. Use JSDoc for observable public library behavior, including side
effects and event timing. Avoid repeating the type signature in prose.

Group static configuration, public fields and private state before accessors,
the constructor, lifecycle callbacks, public methods and private helpers.
Preserve initialization order. Review these choices alongside the lint checks.

### Spacing, class layout and Angular APIs

Use braces for multiline conditionals and loops and for every branch of an
`if` / `else if` / `else` chain, even when each branch fits on one line.
A standalone guard such as `if (!rail) return;` can omit braces.

Leave a blank line after the last import and around test declarations, methods
and constructors. This includes nested tests. ESLint can fix spacing
with `pnpm exec eslint --fix <file>`. Review field dependencies before
reordering declarations. ESLint reports the offending pair without moving it.

Following the [Angular style guide](https://angular.dev/style-guide), group
Angular properties at the top. This project uses the following order:

1. Dependencies acquired with `inject()`
2. Inputs, models and outputs
3. View queries
4. Content queries
5. Remaining fields
6. Getters and setters
7. Constructor
8. Angular lifecycle hooks
9. Public and protected methods
10. Private methods

Use signal-based inputs, outputs and queries. Angular classes must use
`viewChild()` or `viewChild.required()` in place of `@ViewChild`, for example.
Typed linting checks deprecated signatures in apps and libraries, including
Signal Forms rules such as `disabled(path, { when: () => locked() })`.

## Pull request titles

GitHub uses the PR title as the squash commit subject. Use a Conventional
Commit such as `feat(slider): support vertical orientation` or
`fix: cancel pending motion on reset`. The **Validate PR title** check
uses the repository commitlint rules without automatic exceptions for
version tags or merge messages. Run the same check from the root with:

```sh
printf '%s\n' 'feat(slider): support vertical orientation' | pnpm exec commitlint --config .github/commitlint-pr.config.mjs
```

The check runs when a PR targeting main opens, reopens, changes or receives
new commits. If it fails, read the rule errors and edit the title on GitHub.
Saving the corrected title triggers another check without a new commit.

## Review and merge

- Compare the full diff with the issue. Resolve review threads and verify
  the latest commit. If main has advanced, update the branch and rerun CI.
- The **Protect main** ruleset requires a PR, an up-to-date branch, resolved
  review threads and passing **Verify workspace** and **Validate PR title**
  checks from GitHub Actions.
  It blocks force pushes and deletion of main. Only squash merges are allowed.
- GitHub requires zero formal approvals so a solo maintainer can merge.
  AI still needs explicit maintainer approval for the reviewed revision.
  Match the approved head SHA at merge time. If the head changes, review it again.
- After merging, remove the merged work branch, fast-forward local main and
  confirm the linked issue closed and the push workflow passed. Report any
  failure before starting dependent work.
