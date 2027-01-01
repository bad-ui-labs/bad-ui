# Phase 1 verification · Slingshot Slider

The [constitution](../constitution.md) requires deliberate completion and
predictable host state. The [specification](../specs/slingshot-slider.md)
from #45 applies the [contract](../component-contract.md) to this control.
Under [ADR-0003](../decisions/0003-component-architecture.md), #46 builds one
private library, #47 owns motion, #48 owns native forms, #49 covers access
and layout and #50 exercises that same element in the static catalog.
See the [consumer guide](../../libs/components/slingshot-slider.md) for the local API.

## Evidence for #51

Run from a clean checkout with the pinned Node and pnpm versions, Chrome
and Playwright Firefox and WebKit installed. Use separate Nx tasks in
sequence to avoid competing browser zoom tests.

```sh
pnpm install --frozen-lockfile
pnpm exec nx show projects
pnpm exec nx run-many -t lint test:types check:templates test build e2e --parallel=1 --skip-nx-cache
pnpm run format:check
```

The following files are in [components tests](../../libs/components/tests).
The browser suite runs in Chrome, Firefox and WebKit except Chrome-only
checks. The [static Storybook suite](../../apps/storybook/storybook.pw.ts)
uses the built catalog. Both example apps run the same
[form scenario](../../libs/components/tests/framework.integration.ts)
in Chrome against their Vite production builds.

| Requirement | Evidence and scope                                                                                                                                                                             |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001      | motion.ts checks precise aiming and decimal ties. example.pw.ts commits every step of −10…10 in both directions at opposite force and braking limits.                                          |
| FR-002      | slider.pw.ts compares reflections, forecast and landing, one change and silent returns. example.pw.ts submits before and after landing.                                                        |
| FR-003      | slider.pw.ts checks silent fractional writes, range rollback and equal writes. upgrade.pw.ts checks properties set before registration.                                                        |
| FR-004      | slider.pw.ts disables mid-pull and clears host and fieldset locks in either order. accessibility.pw.ts checks tab stops.                                                                       |
| FR-005      | slider.pw.ts advances past the interrupted flight after native reset and checks a zero baseline set in flight.                                                                                 |
| FR-006      | slider.pw.ts checks synchronous FormData, custom validity and the separate minimum. Both framework forms test the two errors independently and together.                                       |
| FR-007      | accessibility.pw.ts and slider.pw.ts check internal focus and a single exit. Framework models display touched state.                                                                           |
| FR-008      | slider.pw.ts interrupts flight with direct and atomic equal writes, a replacement throw and reset. Rejected updates preserve flight.                                                           |
| NFR-001     | Strict compilation covers example.ts and configuration.ts, including rejection of a string step.                                                                                               |
| NFR-002     | accessibility.pw.ts covers keyboard exit, rail semantics, contrast, forced colors and reduced motion. Speech still needs manual testing.                                                       |
| NFR-003     | slider.pw.ts removes the element during flight, reconnects twice, waits past landing and verifies a single change on replay.                                                                   |
| NFR-004     | Uncached commands above exercise unit, browser and catalog regressions. consumer.ts rebuilds over obsolete output.                                                                             |
| NFR-005     | Local archive smoke check below. Repeat on the actual publication candidate.                                                                                                                   |
| NFR-006     | accessibility.pw.ts covers emulated touch, both axes, narrow layouts and Chrome zoom. See [device and assistive technology limits](slingshot-slider-accessibility.md#remaining-manual-checks). |

### Local archive check

On macOS with Node 24.24.0 and pnpm 12.30.1, copied the built dist and
private manifest into a temporary package. Added version 0.0.0-local to
that copy for npm pack. Installed the archive offline in a separate empty
consumer outside the workspace. TypeScript 6 compiled example.ts and
configuration.ts in strict ES2022 mode with bundler resolution and no
workspace configuration. Node imported the slider subpath successfully.
The browser example exercises the workspace build. This smoke check leaves
[tree shaking #38](https://github.com/bad-ui-labs/bad-ui/issues/38),
[registration conflicts #39](https://github.com/bad-ui-labs/bad-ui/issues/39)
and [server imports #40](https://github.com/bad-ui-labs/bad-ui/issues/40)
open for the publication candidate. Release approval is separate.

## Framework boundaries

The [Angular](../../apps/angular-example/main.ts) and
[React](../../apps/react-example/main.tsx) examples import
`@bad-ui-labs/components/slingshot-slider` from the built workspace package.
Each checks an aim at 100 while 50 is still submitted, a landing, focus exit,
validation, one named entry and reset to 50. See the
[local instructions](../../CONTRIBUTING.md#framework-examples).
The [archived experiment](../../apps/slider-spike/README.md) retains its
original comparison pages, measurements and SSR trials.

- Angular Reactive Forms uses the experimental accessor and CUSTOM_ELEMENTS_SCHEMA.
  Phase 2 must remove the consumer schema requirement, verify template-driven
  forms, evaluate Signal Forms and test hydration with the library.
- React uses an uncontrolled JSX field with native listeners and ref cleanup.
  Phase 3 must verify controlled rejection, equal writes, React Hook Form,
  StrictMode and hydration against the library.
- Both adapters still need the full [integration checks](../component-contract.md#integration-checks),
  including different host and native reset values during flight, overlapping
  disabled flags, atomic range bindings and pre-hydration writes. Baseline
  results do not establish library adapter support.
