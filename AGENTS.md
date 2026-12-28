# Working on Bad UI

Bad UI is a collection of intentionally inconvenient, fully functional UI
components. Keep the joke in the interaction. A broken form, a lost value or
an undocumented side effect is a bug.

## Before making changes

- Read the [constitution](docs/constitution.md) and
  [baseline requirements](docs/requirements.md). Reference applicable
  requirement IDs when specifying or testing a control.
- Read the linked issue, its acceptance criteria and the relevant code. Check
  the working tree and preserve unrelated changes.
- Work from decisions recorded in the repository or confirmed by the maintainer.
  Flag conflicting guidance and explain trade-offs before making a significant
  architecture or public API decision. Do not infer agreement from a proposal.
- Write code, comments, documentation, issues and pull requests in English.
  Use Russian with the project maintainer unless asked otherwise.

## Commands and sensitive data

- Before running any shell command or script, explain its purpose and show the
  full command or script in chat. This includes diagnostics, retries, setup,
  builds, tests and verification. Group related commands when useful.
- Reference secrets through environment variables or safe placeholders. Never
  display credentials or commit them. Redact sensitive output.
- Report the outcome, failures and changes after execution. Showing commands
  does not itself require a confirmation pause. Respect approval requirements.

## Development conventions

- From the repository root, use the Node.js version in [.nvmrc](.nvmrc)
  and the pnpm version pinned in [package.json](package.json). Run
  `pnpm install --frozen-lockfile` and `pnpm exec nx show projects`.
  Expect `bad-ui`, `components`, `slider-spike` and `storybook`.
- Place applications in `apps/*` and libraries in `libs/*`. Extend
  [tsconfig.base.json](tsconfig.base.json) in project configurations.
- Keep workspace defaults in [nx.json](nx.json). Put explicit project targets,
  cache settings and project dependencies in a colocated `project.json` with
  a relative path to the Nx project schema. Omit the file when inference
  suffices. See the [root](project.json) and [Storybook](apps/storybook/project.json)
  examples.
- Keep dependencies and scripts in `package.json`. The root manifest retains
  `nx.includedScripts` because Nx reads this filter during script discovery.
  Exclude wrappers such as `storybook:build` to avoid shadowing the target
  they invoke.
- Use Nx and strict TypeScript. Follow [ADR-0003](docs/decisions/0003-component-architecture.md)
  and the [architecture overview](docs/architecture.md). Build the Lit Web
  Component first and keep framework integration in adapters.
- Keep changes focused. Explain new dependencies and breaking changes.
- Group setup, work and results with blank lines. Collect initial inputs
  first and declare intermediate values near use. Keep early guards.
  Put fields before methods and preserve initialization dependencies.
  Separate Arrange, Act and Assert in tests, repeating action and assertion
  pairs for multi-step scenarios.
- Give each function one responsibility. Name values by purpose and units.
  Explain non-obvious decisions and invariants in comments. Document public
  library APIs with JSDoc. Follow the [readability guidelines](CONTRIBUTING.md#readability).

## Verification

- After installing dependencies, run `pnpm test` from the repository root
  for a single Vitest run in Node. Use `pnpm test:watch` during development
  or `pnpm test tests/workspace.test.ts` for one file. A failing assertion
  prints the test name and exits nonzero in single-run mode.
- Run `pnpm test:types` separately to type-check `tests/**/*.test.ts`.
  Browser and framework integration tests will need their own environments.

- Run `pnpm lint` and `pnpm format:check` from the root. Both are read-only.
  Use `pnpm exec prettier --write <file>` for a focused fix. `pnpm format`
  rewrites all supported workspace files.

- During bootstrap, inspect the diff and run `git diff --check` before staging
  or `git diff --cached --check` after staging. For documentation, verify
  relative links and confirm instructions work from the repository root.
- Once tooling exists, inspect the actual scripts and Nx targets. Run the
  relevant formatting, lint, type, test and build checks for affected projects.
  Report what passed, what failed and what could not run.
- Add regression coverage for bug fixes. For form components, test user input,
  programmatic updates, reset, validation, touched and disabled states. Check
  that writing a value from the form does not emit a second change back to it.

## Issues and review

- A development install sets up Husky. On commit, lint-staged applies ESLint
  fixes and Prettier to matching staged files. Commitlint checks the message
  against Conventional Commits. If a hook fails, inspect the staged diff,
  correct the reported problem and retry.
- Track work in GitHub Issues. Use a focused branch from current main, such as
  `docs/3-ai-development-instructions`. Use Conventional Commits.
- Review the full diff against the issue before opening a pull request to main.
  Include the motivation, changes, verification results and any limitations.
  Add `Closes #<number>` when the pull request resolves the issue.
- Leave the pull request open for maintainer review unless explicitly asked
  to merge. Follow the [development workflow](CONTRIBUTING.md), verify
  required checks and squash only the approved head SHA. Keep the issue
  open until merge. Get explicit approval before
  publishing a release.
