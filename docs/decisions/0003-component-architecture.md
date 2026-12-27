# 0003 · Build Slingshot Slider as a Lit Web Component

**Status** — Accepted

Accepted after maintainer review in [Issue #28](https://github.com/bad-ui-labs/bad-ui/issues/28).
Supersedes [ADR-0002](0002-angular-first.md). Strict TypeScript and
[ADR-0001](0001-workspace.md) remain in effect.

## Context

Slingshot Slider is the first library component. Its interaction must behave
consistently in HTML, Angular and React. A landing, cancellation or reset
must have one meaning across all three. The [spike report](../research/component-architecture-spike.md)
records what was tested and which combinations remain unverified.

## Decision

1. Build one Lit-based custom element in strict TypeScript under `libs/`.
   Keep one open shadow root, one interaction implementation and a typed
   DOM interface. Keep framework dependencies out of the element.
2. Make the element responsible for native form participation, keyboard and
   pointer behavior, focus, cancellation and cleanup. Keep business rules
   and touched state with the host. Update committed value and native validity
   before observable callbacks. Disable focus synchronously. Expose a focus
   method so consumers do not query private shadow markup.
3. Start with one installable Web Components package with per-control imports.
   The browser import for a control registers only that control automatically.
   Keep a definition-only entry for explicit registration. Decide names and exact export
   paths in the packaging work. Keep the spike fixtures private in `apps/`.
4. Keep motion and form code local to Slingshot Slider. Share its test scenarios
   across consumers. Extract an internal helper only after another component
   demonstrates the same behavior. Defer a public core package until a separate
   consumer needs a stable independent API.
5. Use a Web Components renderer for [Storybook #29](https://github.com/bad-ui-labs/bad-ui/issues/29).
   Retain real application tests for forms and hydration. Storybook examples
   alone cannot exercise all host lifecycles.

## Alternatives and trade-offs

| Choice                               | Benefit                                                                                         | Cost and reason to revisit                                                                                                                                         |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Angular-first (ADR-0002)             | Native Angular templates, forms and dependency injection with one primary consumer.             | HTML and React reuse would need an additional distribution path. Prefer this if Angular becomes the sole target. No equivalent Angular-native bundle was measured. |
| Vanilla Custom Elements              | Same interaction checks, synchronous DOM updates and 3420 gzip bytes for the standalone slider. | More manual synchronization of attributes and markup. Prefer this if the first-load cost outweighs template maintenance or Lit integration fails.                  |
| Lit Custom Elements (selected)       | Declarative bindings and demonstrated Angular and React host integration.                       | 8712 gzip bytes standalone, a 5292-byte premium over Vanilla. Updates are asynchronous. Native form behavior still needs verification on Lit.                      |
| Separate native framework components | Framework-specific ergonomics and rendering.                                                    | Independent focus, motion and cancellation paths require repeated fixes and parity tests. Revisit if an adapter cannot preserve the contract.                      |

The measured incremental Lit cost was 3182 gzip bytes when the consumer
already used the tested Lit exports. A new consumer cannot assume that saving.
Similar frame cadence gives no performance reason to prefer either renderer.
The decision prioritizes keeping markup and bindings together across
multiple integrations. It accepts the measured first-load premium.

## Integration boundaries

Consumers import the control they use. The default path requires no
`/register` suffix, separate setup import or application call to
`customElements.define`. Framework adapters own browser registration.
Importing a package root must not register the collection. Production builds
must exclude unused controls. Keep server imports safe without DOM globals
and make repeated registration idempotent under the conflict policy in #39.
The [import examples](../architecture.md#distribution) illustrate this contract.

- **HTML.** Use ElementInternals with explicit name, validity, reset and
  disabled handling. Retain a valid zero. Confirm the last committed value
  is the only successful entry while motion is pending.
- **Angular.** A named standalone import in the consumer's `imports` must
  support strict templates without consumer-side `CUSTOM_ELEMENTS_SCHEMA`.
  Standard forms imports still apply. Start with a ControlValueAccessor
  directive and use a thin standalone component if needed to meet this contract.
  Revisit a separate FormValueControl wrapper if automatic state inputs
  and typed Signal Forms models justify a second maintained path.
- **React.** Document direct JSX with typed refs and listener cleanup.
  Keep the controlled rejection and equal-write cases as contract tests.
  A named import of the typed wrapper must be ready to render in JSX. Keep React
  Hook Form in examples and integration tests.
- **Distribution.** Framework adapters can depend on the element through
  its public API. Consumers of HTML alone should install neither framework.
  Separate adapter packages and their version ranges require their own
  consumer checks before release.

## Consequences and review gates

Before the first npm publication, resolve
[tree shaking and entry points #38](https://github.com/bad-ui-labs/bad-ui/issues/38),
[registration conflicts #39](https://github.com/bad-ui-labs/bad-ui/issues/39)
and [server-safe imports #40](https://github.com/bad-ui-labs/bad-ui/issues/40).
Test packed types, a plain Node import and hydration with browser registration.
A guard that silently accepts any existing tag could hide a version conflict.

Before treating the Lit element as ready, repeat the native form and focus
tests on it. Before shipping each Angular or React integration, run the
[integration checks](../component-contract.md#integration-checks) with the
element inside a native form. Verify same-value interruptions, host reset
precedence during motion, overlapping disabled states, validation ownership
and a single submission entry without duplicate change notifications.

Reassess bundle size on the production artifact. Record real device and
screen reader coverage
before claiming support. Reopen the renderer choice if these checks expose
a blocker that the Vanilla implementation avoids.

See the [architecture overview](../architecture.md) for implementation order
and the [control contract](../component-contract.md) for observable behavior.
Release approval remains separate.
