# Component architecture spike

[Issue #28](https://github.com/bad-ui-labs/bad-ui/issues/28) asks whether one
implementation can serve HTML, Angular and React. The evidence below comes
from the private slider trials through [PR #37](https://github.com/bad-ui-labs/bad-ui/pull/37).
[ADR-0003](../decisions/0003-component-architecture.md) proposes a direction
for review. [ADR-0002](../decisions/0002-angular-first.md) is still in effect.

## Reproduce

Use the Node and pnpm versions in [.nvmrc](../../.nvmrc) and
[package.json](../../package.json). Install Chrome and have npm on PATH.
Run from the repository root, sequentially so the measurement runs alone.

```sh
pnpm install --frozen-lockfile
pnpm exec nx show projects
pnpm exec nx run slider-spike:check:templates
pnpm --filter slider-spike e2e
pnpm --filter slider-spike angular:test
pnpm --filter slider-spike react:test
pnpm --filter slider-spike measure
```

The recorded Chrome runs covered 57 comparison, accessibility and native cases,
14 Angular cases and 11 React cases. The measurement command builds a private
archive and uses the local pnpm store. It does not publish anything.
The workspace CI build alone does not run these browser trials.

For manual comparison, run `pnpm --filter slider-spike dev` and follow
**Try native HTML form submission** for the separate native fixture.
Run `pnpm --filter slider-spike angular` or `pnpm --filter slider-spike react`
for framework forms. Press End, inspect the preview, then Enter. Reset during
flight. Repeat with the React **Reject changes** option and compare the model
to the rail after landing.

## Evidence by experiment

### #20 and #21 · Contract and fixture

The [draft contract](../component-contract.md) separates a tentative preview
from a committed form value. The [Slingshot Slider](../specs/slingshot-slider.md)
exercises interruption, bounce, pointer capture and keyboard completion.
The fixture starts and resets at 50 and admits every integer from 0 through 100. The host minimum of 60 is a validation rule. Zero is a value. Empty
and nullable slider models were outside the comparison.

### #22 · Equivalent renderers

[Vanilla and Lit](../../apps/slider-spike/README.md) shared the same interaction
code and shadow CSS. Vanilla synchronously updates DOM nodes. Lit binds state
in templates and schedules updates. Both completed the same motion and
interruption scenarios. Lit reduced manual markup synchronization in this
fixture, but a focus lock cannot wait for its render cycle. The comparison
does not quantify maintenance cost or cover a second component.

### #23 · Angular 22.3.4 with the Lit element

[Direct binding, CVA and Signal Forms](../../apps/slider-spike/angular/README.md)
all worked for numbers. A standalone ControlValueAccessor directive covered
Reactive Forms, ngModel and Signal Forms. FormValueControl added a typed model,
automatic readonly binding and an extra Angular host. Direct use needs
explicit reset handling. Angular's built-in numeric input minimum selector
does not match a custom tag. The trial supplied validation in the host.

The JIT demo hydrated five existing host nodes. Strict ngc checks passed.
Production AOT bundling, other Angular versions and nullable models remain open.

### #24 · React 19.3.1 and React Hook Form 7.94.0 with the Lit element

[Direct JSX and the typed wrapper](../../apps/slider-spike/react/README.md)
reused three server-rendered hosts. An inline lowercase onchange failed to
update the hydrated trial. Native event listeners with cleanup worked.
An uncontrolled field owns its value. A controlled parent that rejects a
landing must restore the accepted value even when React skips an equal prop.
The wrapper provides a focus handle and maps commits and boundary exits.
An equal RHF write needs an explicit interruption signal. Production SSR and
support for other React versions were not established.

Both framework trials registered elements in the browser. Host reuse does
not establish server rendering of shadow content or SSR-safe library imports.

### #25 · Native submission with the Vanilla element

[ElementInternals](../../apps/slider-spike/native.md) preserved zero and the
last committed value in FormData and GET navigation. Fieldset disabling
excluded the score. Reset and writes cancelled motion. Submission and validity
must be current before a synchronous preview-clear listener runs. A separate
confirmation exercised valueMissing because the slider always has a value.
Only the native Vanilla subclass participated in HTML forms. Repeat these
tests on the selected implementation, including a framework inside a native
form to catch duplicate submission or validation.

### #26 · Accessibility and devices

[Chrome checks](../../apps/slider-spike/accessibility.md) covered names, roles,
errors, keyboard paths, focus exit, reduced motion, 200% zoom and emulated
touch and mouse in both orientations. Shift and arrow keys reached every
value at all five forces. Disabled controls rejected focus synchronously.
Read-only rails stayed focusable. Document selectors did not style internal
buttons. The focused shadow child and document host were distinct.

Speech, physical devices, Firefox and Safari remain unverified. Prioritize
spoken previews, the unusual arrow direction, error recovery and focus order.
The comparison labels and error descriptions do not establish framework-wide
accessibility.

### #27 · Distribution and runtime

[Packed production consumers](../../apps/slider-spike/measurements.md)
produced the following sizes in two runs.

| Entry                                    | Raw bytes | Gzip bytes |
| ---------------------------------------- | --------: | ---------: |
| Vanilla                                  |      8938 |       3420 |
| Lit including runtime                    |     23323 |       8712 |
| Slider added to the measured Lit runtime |      8815 |       3182 |

A named root re-export registered both elements. A subpath registered one.
A repeated import deduplicated, while a second independent copy threw
NotSupportedError. The temporary package proved JavaScript import feasibility.
It contained no public declaration or SSR compatibility guarantee.

Median frame intervals were 16.7 ms for both renderers. The designed 500 ms
flight dominated latency. Thirty disconnects per renderer per run left no
observed pending frames, stale commits or detached key responses. These
samples cannot establish CPU equivalence, heap safety or mobile performance.

## Implications for the contract

| Requirements              | Preserve in the next implementation                                                                      |
| ------------------------- | -------------------------------------------------------------------------------------------------------- |
| FR-001, NFR-002, NFR-006  | Keep a deliberate keyboard and touch path, separate preview feedback and visible focus.                  |
| FR-002, FR-003, FR-006    | Synchronize committed state and native validity before callbacks. Restore rejected values silently.      |
| FR-004, FR-005, FR-008    | Treat a write or reset as an action even when its value is unchanged. Lock focus immediately on disable. |
| FR-007                    | Report a single boundary exit when focus leaves the whole control.                                       |
| NFR-001, NFR-004, NFR-005 | Test typed exports and registration in an independent consumer alongside behavioral regressions.         |
| NFR-003                   | Recheck cleanup after removal, remount and interruption on the production implementation.                |

The [baseline requirements](../requirements.md) remain the acceptance criteria.
No public package, browser matrix or framework support range follows from
these trials alone.
