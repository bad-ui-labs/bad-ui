# Slingshot Slider

Pull left to throw right. The number shown while aiming is a forecast.
The form keeps the previous value until the thumb lands.

## Try the local consumer

From the repository root after [setup](../../CONTRIBUTING.md), run:

```sh
pnpm exec nx run components:build
pnpm --filter @bad-ui-labs/components exec vite --host 127.0.0.1 --port 6017 --strictPort
```

Open [the example](http://127.0.0.1:6017/tests/example.html).
Press End on the rail. Preview reads 100 and Committed reads 25.
Press Enter, wait for landing and submit. Submitted reads 100.
Reset restores 25 and clears the submission display. The [markup](tests/example.html)
and [strict TypeScript](tests/example.ts) use native reset and intercept submit
to display FormData locally. [Playwright](tests/example.pw.ts) also submits
during flight and checks for a single 25.

```ts
import '@bad-ui-labs/components/slingshot-slider';

const slider = document.createElement('bad-slingshot-slider');
slider.name = 'volume';
slider.ariaLabel = 'Volume';
slider.addEventListener('change', (event) => console.log(event.detail));
document.querySelector('form')!.append(slider);
```

The private workspace subpath resolves to the build. It registers the tag
when a registry exists and the tag is free. It exports `SlingshotSliderElement`
and types `SliderEvents` and `SliderConfiguration`. There is no published
package or public definition-only path yet. See the [distribution gates](../../docs/architecture.md#distribution).

## DOM API

| Property            | Type                       | Initial value and behavior                                                                                                                                        |
| ------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| min, max, step      | number                     | 0, 100, 1. Positive step must divide the increasing span into distinct representable values.                                                                      |
| defaultValue        | number                     | Initial and reset baseline from the value attribute, otherwise the snapped midpoint. Set null to restore the midpoint. Later baseline writes preserve the commit. |
| value               | number                     | Starts at the baseline. Zero is valid. No empty state. Writes are silent and cancel motion even on equality.                                                      |
| previewValue        | readonly number or null    | Predicted landing, null when idle.                                                                                                                                |
| orientation         | 'horizontal' or 'vertical' | 'horizontal'. Values increase right or up.                                                                                                                        |
| force, deceleration | number                     | Both 1. Force 0.25–4, deceleration 0.25–1.5. Lower deceleration extends travel.                                                                                   |
| energyLoss          | number                     | 20. Integer percent of remaining travel lost per bounce, 0–100. Attribute energy-loss.                                                                            |
| showPrediction      | boolean                    | true. Only show-prediction="false" hides hints. Preview events continue.                                                                                          |
| name                | string                     | Empty. A named enabled field contributes one decimal string.                                                                                                      |
| disabled, readOnly  | boolean                    | false. Boolean attributes disabled and readonly. Disabled host or fieldset blocks focus and submission. Read-only keeps both. Both accept writes.                 |

Finite values clamp and snap from min, ties upward. Non-finite writes are
ignored. Range writes batch in a microtask. For dependent values use
`configure(update: SliderConfiguration): boolean` with optional numeric
min, max, step, value and defaultValue. For example,
`slider.configure({ min: 200, max: 210, step: 5, value: 205, defaultValue: 200 })`
applies immediately. Invalid transactions return false and preserve flight.
See [range rules](../../docs/specs/slingshot-slider.md#atomic-configuration).

- `focus(options?: FocusOptions): void` targets the rail.
  `reset(): void` restores the baseline and cancels motion silently.
- `form: HTMLFormElement | null`, `validity: ValidityState`,
  `validationMessage: string` and `willValidate: boolean` are read-only.
  Use `setCustomValidity(message: string): void` for persistent errors,
  clearing with an empty string. `checkValidity(): boolean` checks and
  `reportValidity(): boolean` also requests feedback. The host owns business
  rules and touched state. A required check cannot fail on an always-present number.

All three events are bubbling, composed, non-cancelable CustomEvents.

| Event          | detail         | Timing                                                                                                                                 |
| -------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| preview-change | number or null | Each changed prediction, then null on cancellation or landing. Commit, form entry and validity are current before clear listeners run. |
| change         | number         | Once after clear for a changed user landing. No echo for host writes, reset or a return to the anchor.                                 |
| focus-exit     | number         | Current commit when leaving the entire control. Internal focus moves stay inside.                                                      |

## Input and appearance

Drag with one finger or mouse, then release. Pull down to launch up.
The rail captures touch gestures. Scroll outside it. Travel depends on
distance, force and braking. Reduced motion lands immediately.

Arrows pull 1% per press. Shift+Right/Up or Increase adds one step,
Shift+Left/Down or Decrease subtracts one. Home and End aim at the bounds.
Press Enter, Space or Launch to confirm. Escape cancels even in flight.
Tab within the control to keep aiming. Leaving cancels an unlaunched aim
and lets an existing flight finish.

Set aria-label on the host. Style its width, inherited font and text color
from the page. The example sets `--accent` on the host (default #4538db).
Recheck contrast after overrides. Shadow selectors and internal positioning
variables are implementation details. See [coverage and limitations](../../docs/research/slider-phase-1.md).
