# Working on Bad UI

Bad UI is a collection of intentionally inconvenient, fully functional UI
components. Keep the joke in the interaction. A broken form, a lost value or
an undocumented side effect is a bug.

## Task context

- Prefer one chat per issue, including PR review fixes. When handing off,
  share the issue, PR, branch, pending decisions and next step. Use repository
  docs and GitHub for details. Avoid copying the conversation history.

- Read the [constitution](docs/constitution.md) and
  [baseline requirements](docs/requirements.md). Reference applicable
  requirement IDs when specifying or testing a control.
- Read the linked issue, its acceptance criteria and the relevant code. Check
  the working tree and preserve unrelated changes.
- Work from decisions recorded in the repository or confirmed by the maintainer.
  Flag conflicting guidance and explain trade-offs before making a significant
  architecture or public API decision. Do not infer agreement from a proposal.

## Commands and sensitive data

- Before every shell command or script, including retries and diagnostics,
  briefly explain its purpose and show it in full. Group related commands.
  Wait for approval only when required.
- Reference secrets through environment variables or safe placeholders. Never
  display credentials or commit them. Redact sensitive output.
- Reuse unchanged context and results. Search first, read relevant sections
  and expand when needed. Keep full logs out of chat. Preserve exit codes
  and inspect failures before retrying.
- Summarize results and changes once per command group. Report meaningful
  progress, decisions and blockers. Prefer GitHub check summaries and wait
  for status changes. Keep final reports to outcomes, verification, gaps
  and relevant links.

## Development conventions

- From the repository root, use the Node.js version in [.nvmrc](.nvmrc)
  and the pnpm version pinned in [package.json](package.json). For setup
  or after dependency changes, run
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

- Husky runs [lint-staged](.lintstagedrc.json) for ESLint and Prettier on
  matching staged files and Commitlint for Conventional Commits. Repeat
  checks only for missing coverage, changed rules or troubleshooting.
  If a hook fails, inspect the staged diff, fix the cause and retry.
- During development, run the smallest relevant test or Nx target. Before
  pushing code, cover affected type checks, templates, tests, builds and
  browser tests. For changes spanning projects, use
  `pnpm exec nx affected --base=main -t test:types check:templates test build e2e`.
  Leave comprehensive workspace verification to CI.
- Review the diff and run `git diff --cached --check` after staging. For
  documentation-only changes, verify changed links and commands and skip
  unrelated builds and tests. Report failures and any unverified behavior.
- Add regression coverage for bug fixes. For form components, test user input,
  programmatic updates, reset, validation, touched and disabled states. Check
  that writing a value from the form does not emit a second change back to it.

## Issues and review

- Track work in GitHub Issues. Use a focused branch from current main.
- Review the full diff against the issue before opening a pull request to main.
  Include the motivation, changes, verification results and any limitations.
  Add `Closes #<number>` when the pull request resolves the issue.
- Leave the pull request open for maintainer review unless explicitly asked
  to merge. Follow the [development workflow](CONTRIBUTING.md), verify
  required checks and squash only the approved head SHA. Keep the issue
  open until merge. Get explicit approval before
  publishing a release.
