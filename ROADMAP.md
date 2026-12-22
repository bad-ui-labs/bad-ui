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

**Architecture spike (in progress)** — Prototype the [Slingshot Slider](docs/specs/slingshot-slider.md). Try it in native forms,
Angular and React. Record what adapters add and revisit
[the Angular-first decision](docs/decisions/0002-angular-first.md) with that evidence.

## Planned next

**Storybook** — Set up isolated examples for interaction review once the
rendering approach is selected.

**Phase 1 · Slingshot Slider** — Build the first library component using the
approach selected after the spike. Document the public API and test it in a real
form, including validation, programmatic updates, reset and disabled state.
Review the design before extracting shared code.

## Proposed phases

The order and scope below are open for discussion.

| Phase                              | Outcome                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| 2 · Showcase                       | Visitors can try the component and inspect a working example.                   |
| 3 · First public release           | A separate application can install the package from npm.                        |
| 4 · Collection                     | Additional components demonstrate which patterns are worth sharing.             |
| 5 · Framework support              | Ship integrations justified by the spike and verify shared behavior.            |
| 6 · Quality checks                 | Track bundle size, browser compatibility and API changes.                       |
| 7 · Accessibility and adaptability | Review the collection across devices, input methods and assistive technologies. |
| 8 · Stable release                 | Document compatibility and migration expectations for 1.0.                      |

See the [decision records](docs/decisions/README.md) for the current technical direction.
