# Slingshot Slider comparison

See [bundle and runtime measurements](measurements.md) for packed consumer
sizes, duplicate registration and cleanup results.

See [accessibility and responsive interaction](accessibility.md) for keyboard,
focus, zoom and pointer checks and the remaining screen reader work.

For the Angular integration trial, see [Angular forms and hydration](angular/README.md).
For direct JSX and React Hook Form, see [React forms and hydration](react/README.md).

For [issue #22](https://github.com/bad-ui-labs/bad-ui/issues/22), both tags implement
the [same fixture](../../docs/specs/slingshot-slider.md) and follow the
[form contract](../../docs/component-contract.md). This private app uses a simulated
host with a minimum of 60. The separate [native form trial](native.md)
uses the Vanilla implementation and real HTML submission.

## Storybook

After `pnpm install --frozen-lockfile`, run this from the repository root
to open [Storybook](http://127.0.0.1:6006) with the Web Components renderer.

```sh
pnpm --filter slider-spike storybook
```

Under **Controls → Slingshot Slider**, try Default, Disabled, Invalid,
Reset and Interrupted. Watch the preview, value, change count and last event.
For Interrupted, press End and Enter on the slider, then choose Write 25
before landing. Reduced motion skips the flight.

Build the static site and test all five stories in Google Chrome from the root.

```sh
pnpm --filter slider-spike storybook:build
pnpm --filter slider-spike storybook:test
```

The test serves `apps/slider-spike/dist/storybook` on port 6016. Rebuild
after edits or a regular Vite build, which clears the output directory.
These stories exercise the private Lit prototype with a simulated host.
They cover commits and silent writes (FR-002, FR-003), disabled state
(FR-004), reset (FR-005) and interrupted motion (FR-008). Invalid shows
minimum feedback only. Native submission, framework forms and hydration
require separate browser tests. No deployment is configured.

## Reproduce

From the repository root with the pinned Node and pnpm versions and Google Chrome installed:

```sh
pnpm install --frozen-lockfile
pnpm --filter slider-spike build
pnpm --filter slider-spike e2e
pnpm --filter slider-spike dev
```

Playwright starts its own Vite server on 127.0.0.1:4173. The last command starts
the interactive demo at the URL printed by Vite. Root Vitest does not run this suite.

Try ×4 and pull left by one fifth of the track. Look for the return arrow at 100
and a preview of 70. Release and watch the host stay invalid at 50 until landing.
Reset, switch to vertical and pull down instead. Try Escape during flight.
Tab between the rail and buttons, then out of the control to see touched state.

[The browser suite](slider.e2e.ts) runs the same cases for both tags. It uses
200 px tracks for pointer traces, reduced motion for the reflection table and
real time for cancellation. It also covers all steps via keyboard events, touch
taps, narrow layout and reconnection at 200% CSS zoom. Chrome emulation leaves
physical touch devices, browser zoom and screen reader checks open.

## Comparison

[Shared logic](slider.ts) owns capture, focus, animation frames, reflection and
cancellation. The host sets JS properties `value`, `disabled`, `readOnly`,
`forceMultiplier` and `orientation`, reads `previewValue` (null when idle) and
calls `reset()`. Bubbling events carry the tentative number or null
(`preview-change`), changed landing (`change`) or committed value on exit
(`focus-exit`) in `detail`. Names are experimental.

| Concern      | [Vanilla](vanilla.ts)                                                                                 | [Lit](lit.ts)                                                                                                         |
| ------------ | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Lifecycle    | Creates the shadow tree once. Refresh writes DOM synchronously.                                       | Calls superclass hooks and schedules rendering via requestUpdate. Await updateComplete before inspecting updated DOM. |
| Styling      | Inserts the local stylesheet into each shadow root.                                                   | Uses static styles with trusted build-time CSS.                                                                       |
| Registration | Defines vanilla-slider on module import. No runtime dependency.                                       | Defines lit-slider the same way. Requires Lit at runtime.                                                             |
| Maintenance  | Markup and update selectors must stay in sync. Each refresh queries the tree and rewrites attributes. | Bindings live with the markup. Lit tracks changed parts but introduces asynchronous rendering.                        |

**Candidate for integration trials: Lit.** Keeping ARIA, disabled state and
preview bindings together reduces the chance of missing a DOM update when
adding states. Both versions still need identical cleanup on disconnect.
Vanilla remains a useful fallback if dependency size or synchronous DOM reads
matter to adapters. The combined demo build cannot isolate runtime cost.
Check property writes, event ordering and focus across framework boundaries
before recording an architecture decision.
