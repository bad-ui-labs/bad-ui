# Bad UI roadmap

Follow the [GitHub milestones](https://github.com/bad-ui-labs/bad-ui/milestones)
for progress. Each phase has a verifiable outcome.

## Completed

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

**[Storybook #29](https://github.com/bad-ui-labs/bad-ui/issues/29)** — The
Web Components catalog supports local interaction review and a static build.

**[Phase 1 · Slingshot Slider](https://github.com/bad-ui-labs/bad-ui/milestone/3)**
— The [Lit element and local example](libs/components/slingshot-slider.md) support
native forms. Storybook uses the library. The [verification record](docs/research/slider-phase-1.md)
separates browser evidence from adapter, device and publication checks.

## Framework adapters

Verify the same slider in both frameworks before the first npm release.
Each adapter consumes the typed element directly. Keep interaction, motion
and native form participation in Lit. Run the [shared integration checks](docs/component-contract.md#integration-checks)
in real applications alongside the Web Components catalog.

### [Phase 2 · Angular adapter](https://github.com/bad-ui-labs/bad-ui/milestone/4)

Build `libs/angular` after Phase 1. A standalone import must work with strict
templates and register the slider automatically. Verify ControlValueAccessor
with Reactive Forms and template-driven forms. Evaluate Signal Forms before
deciding whether a separate FormValueControl integration is justified.
Check server rendering, hydration and cleanup in an Angular consumer.

### [Phase 3 · React adapter](https://github.com/bad-ui-labs/bad-ui/milestone/5)

Build `libs/react` after Phase 2. Verify direct JSX and a typed wrapper with
automatic registration. Test controlled rejection, uncontrolled values,
React Hook Form, server rendering, hydration and cleanup under StrictMode.
React consumers must be able to use the slider independently of Angular.

| Work                            | Angular                                                | React                                                  |
| ------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| Library and strict consumer     | [#57](https://github.com/bad-ui-labs/bad-ui/issues/57) | [#62](https://github.com/bad-ui-labs/bad-ui/issues/62) |
| Slider integration              | [#58](https://github.com/bad-ui-labs/bad-ui/issues/58) | [#63](https://github.com/bad-ui-labs/bad-ui/issues/63) |
| Forms and validation            | [#59](https://github.com/bad-ui-labs/bad-ui/issues/59) | [#64](https://github.com/bad-ui-labs/bad-ui/issues/64) |
| SSR, hydration and cleanup      | [#60](https://github.com/bad-ui-labs/bad-ui/issues/60) | [#65](https://github.com/bad-ui-labs/bad-ui/issues/65) |
| Usage guide and consumer checks | [#61](https://github.com/bad-ui-labs/bad-ui/issues/61) | [#66](https://github.com/bad-ui-labs/bad-ui/issues/66) |

## Distribution and growth

**Phase 4 · Packaging and first npm release** — Validate the Web Components,
Angular and React packages in independent consumers. Include a working showcase
with installation examples. Publish only after explicit release approval.

Check the packed artifacts for
[entry points #38](https://github.com/bad-ui-labs/bad-ui/issues/38),
[registration #39](https://github.com/bad-ui-labs/bad-ui/issues/39)
and [SSR imports #40](https://github.com/bad-ui-labs/bad-ui/issues/40).

**Phase 5 · Collection** — Build each new control as a Web Component first,
then add Angular and React support. Use the shared catalog for visual review.
Extract common behavior only when multiple controls need it. Evaluate direct
use in Vue or Svelte before considering further adapters.

## Proposed later phases

The order and scope below are open for discussion.

| Phase                              | Outcome                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| 6 · Quality checks                 | Track bundle size, browser compatibility and API changes.                       |
| 7 · Accessibility and adaptability | Review the collection across devices, input methods and assistive technologies. |
| 8 · Stable release                 | Document compatibility and migration expectations for 1.0.                      |

See the [decision records](docs/decisions/README.md) for the current technical direction.
