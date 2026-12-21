# 0001 · Use Nx and pnpm for the workspace

**Status** — Accepted

## Context

Library code, examples and a future showcase will evolve together. A change
to a component should be testable alongside the examples that consume it.

## Decision

Keep projects in one Nx workspace. Use pnpm for dependency installation and
Nx for project tasks. Pin Node.js in [.nvmrc](../../.nvmrc). During
[workspace setup](https://github.com/bad-ui-labs/bad-ui/issues/5), pin pnpm
in the root package manifest and commit one lockfile.

## Alternatives and consequences

Separate repositories allow independent tooling but complicate changes that
span a library and its examples. npm workspaces can also support a monorepo.
We chose pnpm for its dependency isolation and shared package store.
Contributors must use the pinned toolchain. We still need consumer tests to
catch missing dependencies in published packages.
