# Bad UI roadmap

Use the [Phase 0 milestone](https://github.com/bad-ui-labs/bad-ui/milestone/1)
for live progress. This roadmap describes outcomes rather than release dates.

## Current work

**Phase 0 · Project bootstrap** — A contributor can clone the repository,
install pinned dependencies and run the same checks locally and in CI.

- [Workspace and dependency management](https://github.com/bad-ui-labs/bad-ui/issues/5)
- [Linting and formatting](https://github.com/bad-ui-labs/bad-ui/issues/6)
- [Automated tests](https://github.com/bad-ui-labs/bad-ui/issues/7)
- [Continuous integration](https://github.com/bad-ui-labs/bad-ui/issues/8)
- [Contribution workflow](https://github.com/bad-ui-labs/bad-ui/issues/9)

## Planned next

**Phase 1 · First component** — Choose one interaction, specify its behavior
and implement it in Angular. Document the public API and test it in a real
form, including validation, programmatic updates, reset and disabled state.
Review the design before extracting shared code.

## Proposed phases

The order and scope below are open for discussion.

| Phase | Outcome |
| --- | --- |
| 2 · Showcase | Visitors can try the component and inspect a working example. |
| 3 · First public release | A separate application can install the package from npm. |
| 4 · Collection | Additional components demonstrate which patterns are worth sharing. |
| 5 · Framework support | Evaluate React and Web Components against the same behavior tests. |
| 6 · Quality checks | Track bundle size, browser compatibility and API changes. |
| 7 · Community | Publish design case studies and improve contributor onboarding. |
| 8 · Stable release | Document compatibility and migration expectations for 1.0. |

See the [decision records](docs/decisions/README.md) for the current technical direction.
