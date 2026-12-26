# Bad UI roadmap

Use the [Phase 0 milestone](https://github.com/bad-ui-labs/bad-ui/milestone/1)
for live progress. This roadmap describes outcomes rather than release dates.

## Current work

**Phase 0 · Project bootstrap (complete)** — Reproduce the workspace from a clean clone
and run the same checks locally and in CI.

- [Project constitution](docs/constitution.md) and [baseline requirements](docs/requirements.md)
- [Workspace and dependency management](https://github.com/bad-ui-labs/bad-ui/issues/5)
- [Linting and formatting](https://github.com/bad-ui-labs/bad-ui/issues/6)
- [Automated tests](https://github.com/bad-ui-labs/bad-ui/issues/7)
- [Continuous integration](https://github.com/bad-ui-labs/bad-ui/issues/8)
- [Development workflow and repository governance](https://github.com/bad-ui-labs/bad-ui/issues/9)

**Architecture decision (accepted)** — Build the first component with Lit.
See [ADR-0003](docs/decisions/0003-component-architecture.md), the
[evidence](docs/research/component-architecture-spike.md) and the
[architecture overview](docs/architecture.md).

## Planned next

**[Storybook #29](https://github.com/bad-ui-labs/bad-ui/issues/29)** — Use
the Web Components renderer for local interaction review and a static build.

**Phase 1 · [Slingshot Slider](docs/specs/slingshot-slider.md)** — Build the
Lit element under `libs/`. Document its typed API and verify native forms,
focus, accessibility, reset and interrupted writes. Keep slider logic local.
Check the integration fixtures against the library element.

Before publishing the Web Components package, verify
[entry points #38](https://github.com/bad-ui-labs/bad-ui/issues/38),
[registration #39](https://github.com/bad-ui-labs/bad-ui/issues/39)
and [SSR imports #40](https://github.com/bad-ui-labs/bad-ui/issues/40).

## Proposed phases

The order and scope below are open for discussion.

| Phase                              | Outcome                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| 2 · Showcase                       | Visitors can try the component and inspect a working example.                         |
| 3 · First public release           | A separate application can install the package from npm.                              |
| 4 · Collection                     | Additional components demonstrate which patterns are worth sharing.                   |
| 5 · Framework support              | Verify and ship Angular support first, then React. Evaluate Vue and Svelte if needed. |
| 6 · Quality checks                 | Track bundle size, browser compatibility and API changes.                             |
| 7 · Accessibility and adaptability | Review the collection across devices, input methods and assistive technologies.       |
| 8 · Stable release                 | Document compatibility and migration expectations for 1.0.                            |

See the [decision records](docs/decisions/README.md) for the current technical direction.
